import { spawn } from 'node:child_process';
import { log, fmtDuration } from './util.js';

export class RecoveryManager {
  constructor({
    enabled = true,
    autoRestart = true,
    restartAfterMs = 5 * 60 * 1000,
    checkIntervalMs = 20 * 1000,
    backoffBaseMs = 10 * 1000,
    backoffMaxMs = 60 * 1000,
    healthFailsBeforeReconnect = 2,
    probe = async () => true,
    reconnect = async () => 'up',
    onRestart = null,
    now = () => Date.now(),
    setTimer = (fn, ms) => setTimeout(fn, ms),
    clearTimer = (t) => clearTimeout(t),
    logger = log,
  } = {}) {
    Object.assign(this, {
      enabled, autoRestart, restartAfterMs, checkIntervalMs,
      backoffBaseMs, backoffMaxMs, healthFailsBeforeReconnect,
      probe, reconnect, onRestart, now, setTimer, clearTimer,
    });
    this.log = logger;
    this.timer = null;
    this.stopped = false;
    this.checking = false;
    this.restarting = false;
    this.consecutiveFails = 0;
    this.reconnectAttempts = 0;
    this.downSince = null;
    this.lastOkAt = now();
    this.lastFailureReason = '';
    this.restartCount = Number(process.env.WA_RECOVERY_RESTART_COUNT || 0);
  }

  start() {
    if (!this.enabled) return;
    this.stop();
    this.stopped = false;
    this._schedule(this.checkIntervalMs);
  }

  stop() {
    this.stopped = true;
    if (this.timer !== null) { this.clearTimer(this.timer); this.timer = null; }
  }

  _schedule(ms) {
    if (this.stopped || this.restarting) return;
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.tick().catch((e) => this.log('recovery tick error:', e?.message || e));
    }, ms);
    if (typeof this.timer?.unref === 'function') this.timer.unref();
  }

  markHealthy() {
    if (this.downSince !== null) {
      this.log(`recovery: restored after ${fmtDuration(this.now() - this.downSince)} (${this.reconnectAttempts} attempt(s))`);
    }
    this.consecutiveFails = 0;
    this.reconnectAttempts = 0;
    this.downSince = null;
    this.lastFailureReason = '';
    this.lastOkAt = this.now();
  }

  markDown(reason = 'connection lost') {
    if (this.downSince === null) {
      this.downSince = this.now();
      this.log(`recovery: connection down (${reason}) — retrying up to ${fmtDuration(this.restartAfterMs)} before restart`);
    }
    this.lastFailureReason = reason;
  }

  async tick() {
    if (this.stopped || this.checking || this.restarting) return;
    this.checking = true;
    try {
      let ok = false;
      try { ok = Boolean(await this.probe()); }
      catch (e) { ok = false; this.lastFailureReason = e?.message || 'probe error'; }

      if (ok) { this.markHealthy(); this._schedule(this.checkIntervalMs); return; }

      this.consecutiveFails += 1;
      this.markDown(this.lastFailureReason || 'health probe failed');
      const downForMs = this.now() - this.downSince;

      if (this.autoRestart && downForMs >= this.restartAfterMs) {
        await this.triggerRestart(`down for ${fmtDuration(downForMs)} (${this.lastFailureReason})`);
        return;
      }

      if (this.consecutiveFails >= this.healthFailsBeforeReconnect) {
        this.reconnectAttempts += 1;
        this.log(`recovery: reconnect #${this.reconnectAttempts} (down ${fmtDuration(downForMs)} / ${fmtDuration(this.restartAfterMs)})`);
        let res = 'retry';
        try { res = await this.reconnect(); }
        catch (e) { this.lastFailureReason = e?.message || 'reconnect error'; }

        if (res === 'up') { this.markHealthy(); this._schedule(this.checkIntervalMs); return; }
        if (res === 'fatal') { this.log('recovery: fatal config error — stopping loop'); this.stop(); return; }
        if (this.autoRestart && this.downSince !== null && this.now() - this.downSince >= this.restartAfterMs) {
          await this.triggerRestart(`still down after reconnect #${this.reconnectAttempts}`);
          return;
        }
        const delay = Math.min(this.backoffMaxMs, Math.max(this.backoffBaseMs, this.backoffBaseMs * Math.pow(2, Math.min(4, this.reconnectAttempts - 1))));
        this._schedule(delay);
        return;
      }
      this._schedule(Math.min(this.checkIntervalMs, this.backoffBaseMs));
    } finally {
      this.checking = false;
    }
  }

  async triggerRestart(reason) {
    if (this.restarting) return;
    this.restarting = true;
    this.stop();
    this.restartCount += 1;
    this.log(`recovery: auto-restarting server (#${this.restartCount}) — ${reason}`);
    if (this.onRestart) { await this.onRestart(reason, this.restartCount); return; }
    spawnSelfRestart(this.restartCount);
  }

  status() {
    const downForMs = this.downSince !== null ? this.now() - this.downSince : 0;
    return {
      enabled: this.enabled,
      autoRestart: this.autoRestart,
      healthy: this.downSince === null,
      downFor: downForMs ? fmtDuration(downForMs) : '0s',
      restartAfter: fmtDuration(this.restartAfterMs),
      reconnectAttempts: this.reconnectAttempts,
      restartCount: this.restartCount,
      lastOkAt: new Date(this.lastOkAt).toISOString(),
      lastFailureReason: this.lastFailureReason || null,
    };
  }
}

export function spawnSelfRestart(restartCount = 1, { cleanup } = {}) {
  try { cleanup?.(); } catch { /* ignore */ }
  const child = spawn(process.execPath, process.argv.slice(1), {
    cwd: process.cwd(),
    env: { ...process.env, WA_RECOVERY_RESTART_COUNT: String(restartCount) },
    detached: true,
    stdio: 'inherit',
  });
  child.unref();
  setTimeout(() => process.exit(0), 250);
}
