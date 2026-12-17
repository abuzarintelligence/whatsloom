import path from 'node:path';
import crypto from 'node:crypto';

function normFile(p) {
  return path.resolve(String(p || '')).replace(/[\\/]+$/, '').toLowerCase();
}

/**
 * Cross-agent file mutex with natural-language contention negotiation.
 * When agent A tries to edit/lock a file held by agent B:
 *   - A gets a clear natural-language response naming B and explaining the request was sent.
 *   - B receives a direct message asking when B will be free.
 *   - When B replies (mutex_reply) or releases (mutex_release), A is notified automatically.
 */
export class FileMutex {
  constructor({ notifyAgent = () => {}, defaultTtlMs = 15 * 60_000 } = {}) {
    this.notifyAgent = notifyAgent;
    this.defaultTtlMs = defaultTtlMs;
    this.locks = new Map();    // normPath -> { filePath, holder, reason, acquiredAt, expiresAt }
    this.requests = new Map(); // reqId -> { id, normPath, filePath, requester, holder, note, createdAt, status }
  }

  _gc() {
    const now = Date.now();
    for (const [k, lock] of this.locks) {
      if (lock.expiresAt && now > lock.expiresAt) {
        this.locks.delete(k);
      }
    }
  }

  /**
   * Attempts to acquire/refresh a lock for `agentName` on `filePath`.
   * If held by another agent, notifies the holder and returns a natural-language denial.
   */
  acquire(filePath, agentName, { reason = 'editing', ttlMs = this.defaultTtlMs, notify = true } = {}) {
    this._gc();
    const key = normFile(filePath);
    const existing = this.locks.get(key);
    const now = Date.now();

    if (!existing || existing.holder === agentName) {
      const lock = {
        filePath: path.resolve(filePath),
        holder: agentName,
        reason: existing?.holder === agentName && !reason ? existing.reason : reason,
        acquiredAt: existing?.holder === agentName ? existing.acquiredAt : now,
        expiresAt: ttlMs > 0 ? now + ttlMs : 0,
      };
      this.locks.set(key, lock);
      return { ok: true, lock };
    }

    const reqId = crypto.randomBytes(4).toString('hex');
    const heldSec = Math.max(1, Math.round((now - existing.acquiredAt) / 1000));
    const req = {
      id: reqId,
      normPath: key,
      filePath: existing.filePath,
      requester: agentName,
      holder: existing.holder,
      note: reason,
      createdAt: now,
      status: 'pending',
    };
    this.requests.set(reqId, req);

    const holderMsg = `[FILE LOCK REQUEST] Agent "${agentName}" wants to access "${existing.filePath}" (${reason}), which you are currently working on (${existing.reason}, held for ${heldSec}s). When will you be free? Reply via team_message(to="${agentName}", text="...") — the lock clears automatically when it expires or your session ends.`;

    if (notify) {
      try {
        this.notifyAgent(existing.holder, holderMsg, { type: 'mutex_request', reqId, from: agentName });
      } catch { /* best effort */ }
    }

    return {
      ok: false,
      holder: existing.holder,
      requestId: reqId,
      message: `Agent "${existing.holder}" is currently working on "${existing.filePath}" (${existing.reason}, held for ${heldSec}s). I have sent "${existing.holder}" a message asking when it will be free (request id: ${reqId}). You will receive their reply automatically in your next tool result or whatsapp_wait_for_message.`,
    };
  }

  /**
   * Checks whether `filePath` is locked by another agent without failing if free.
   * If free, acquires a soft lock for `agentName`.
   */
  checkOrAcquire(filePath, agentName, reason = 'writing') {
    return this.acquire(filePath, agentName, { reason });
  }

  /**
   * Holder replies to a lock contention request; message is forwarded to the requester.
   */
  reply(requestId, fromAgent, message) {
    const req = this.requests.get(requestId);
    if (!req) {
      throw new Error(`Mutex request "${requestId}" not found.`);
    }
    if (req.holder !== fromAgent) {
      throw new Error(`Only the lock holder ("${req.holder}") can reply to request "${requestId}".`);
    }
    req.status = 'replied';
    req.reply = message;
    req.repliedAt = Date.now();
    const msg = `[MUTEX REPLY ${requestId}] Agent "${fromAgent}" about "${req.filePath}": ${message}`;
    try {
      this.notifyAgent(req.requester, msg, { type: 'mutex_reply', reqId: requestId, from: fromAgent });
    } catch { /* best effort */ }
    return { ok: true, requestId, notified: req.requester, message };
  }

  /**
   * Releases a file lock and notifies any pending requesters immediately.
   */
  release(filePath, agentName, { force = false } = {}) {
    this._gc();
    const key = normFile(filePath);
    const existing = this.locks.get(key);
    if (!existing) return { ok: true, released: false, message: `No active lock on "${filePath}".` };
    if (!force && existing.holder !== agentName) {
      return {
        ok: false,
        message: `Cannot release "${existing.filePath}" — it is locked by "${existing.holder}", not "${agentName}".`,
      };
    }

    this.locks.delete(key);
    const notified = [];
    for (const [id, req] of this.requests) {
      if (req.normPath === key && req.status !== 'released') {
        req.status = 'released';
        notified.push(req.requester);
        try {
          this.notifyAgent(
            req.requester,
            `[MUTEX RELEASED ${id}] Agent "${existing.holder}" released "${existing.filePath}". You can access it now.`,
            { type: 'mutex_released', reqId: id, from: existing.holder }
          );
        } catch { /* best effort */ }
      }
    }
    return { ok: true, released: true, filePath: existing.filePath, notified };
  }

  releaseAll(agentName) {
    let count = 0;
    for (const lock of [...this.locks.values()]) {
      if (lock.holder === agentName) {
        this.release(lock.filePath, agentName, { force: true });
        count++;
      }
    }
    return count;
  }

  list() {
    this._gc();
    return {
      locks: [...this.locks.values()].map((l) => ({
        filePath: l.filePath,
        holder: l.holder,
        reason: l.reason,
        heldSeconds: Math.max(0, Math.round((Date.now() - l.acquiredAt) / 1000)),
      })),
      pendingRequests: [...this.requests.values()]
        .filter((r) => r.status === 'pending')
        .map((r) => ({
          id: r.id,
          filePath: r.filePath,
          requester: r.requester,
          holder: r.holder,
          note: r.note,
        })),
    };
  }
}
