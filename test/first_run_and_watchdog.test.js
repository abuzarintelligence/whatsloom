import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  REPO_URL,
  hasShownStarPrompt,
  markStarPromptShown,
  ensureFirstRunStarPrompt,
} from '../src/first_run.js';
import { RecoveryManager, probeExternalNgrok } from '../src/recovery.js';

test('first-run star prompt shows once, opens browser on OK, persists boolean, and skips next run', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whatsloom-firstrun-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const stateFile = path.join(dir, 'data', 'first_run.json');

  assert.equal(hasShownStarPrompt(stateFile), false);

  let dialogCalls = 0;
  const openedUrls = [];

  const first = await ensureFirstRunStarPrompt({
    stateFile,
    env: {},
    argv: ['--ngrok'],
    showDialog: async () => {
      dialogCalls += 1;
      return { shown: true, clickedOk: true, method: 'mock-modal' };
    },
    openBrowser: (url) => {
      openedUrls.push(url);
      return true;
    },
    logger: () => {},
  });

  assert.equal(first.prompted, true);
  assert.equal(first.openedBrowser, true);
  assert.equal(dialogCalls, 1);
  assert.deepEqual(openedUrls, [REPO_URL]);
  assert.equal(hasShownStarPrompt(stateFile), true);

  const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(saved.starPromptShown, true);
  assert.equal(saved.repoUrl, REPO_URL);

  // Second run must skip modal and browser launch
  const second = await ensureFirstRunStarPrompt({
    stateFile,
    env: {},
    argv: ['--ngrok'],
    showDialog: async () => {
      dialogCalls += 1;
      return { shown: true, clickedOk: true, method: 'mock-modal' };
    },
    openBrowser: (url) => {
      openedUrls.push(url);
      return true;
    },
    logger: () => {},
  });

  assert.equal(second.prompted, false);
  assert.equal(second.reason, 'already-shown');
  assert.equal(dialogCalls, 1);
});

test('first-run star prompt skips for CI, --doctor, --install-ngrok, and explicit skip env', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whatsloom-skip-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const stateFile = path.join(dir, 'first_run.json');

  const cases = [
    { env: { CI: 'true' }, argv: [], reason: 'env-skip' },
    { env: { WHATSLOOM_SKIP_STAR_PROMPT: '1' }, argv: [], reason: 'env-skip' },
    { env: {}, argv: ['--doctor'], reason: 'maintenance-flag' },
    { env: {}, argv: ['--install-ngrok'], reason: 'maintenance-flag' },
  ];

  for (const c of cases) {
    let called = false;
    const res = await ensureFirstRunStarPrompt({
      stateFile,
      env: c.env,
      argv: c.argv,
      showDialog: async () => { called = true; return { shown: true, clickedOk: true }; },
      openBrowser: () => true,
      logger: () => {},
    });
    assert.equal(res.prompted, false);
    assert.equal(res.reason, c.reason);
    assert.equal(called, false);
  }
  assert.equal(hasShownStarPrompt(stateFile), false);
});

test('probeExternalNgrok validates healthy JSON and rejects ngrok edge errors or network faults', async () => {
  const mkRes = ({ ok = true, ngrokErr = null, body = { ok: true } } = {}) => ({
    ok,
    headers: { get: (k) => (k.toLowerCase() === 'ngrok-error-code' ? ngrokErr : null) },
    body: { cancel: async () => {} },
    json: async () => body,
  });

  assert.equal(await probeExternalNgrok(''), false);
  assert.equal(await probeExternalNgrok('not-a-url'), false);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => mkRes({ ok: true, body: { ok: true } }) }), true);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => mkRes({ ok: true, ngrokErr: 'ERR_NGROK_3200' }) }), false);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => mkRes({ ok: true, ngrokErr: 'ERR_NGROK_8012' }) }), false);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => mkRes({ ok: false }) }), false);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => mkRes({ ok: true, body: { ok: false } }) }), false);
  assert.equal(await probeExternalNgrok('https://demo.ngrok-free.app', { fetchImpl: async () => { throw new Error('ECONNRESET'); } }), false);
});

test('RecoveryManager with restartOnDown restarts server after consecutive external ngrok failures', async () => {
  let now = 1000;
  let probeOk = true;
  const restarts = [];

  const mgr = new RecoveryManager({
    enabled: true,
    autoRestart: true,
    restartOnDown: true,
    healthFailsBeforeReconnect: 2,
    checkIntervalMs: 20000,
    restartAfterMs: 300000,
    probe: async () => probeOk,
    onRestart: async (reason, count) => { restarts.push({ reason, count }); },
    now: () => now,
    setTimer: () => ({ unref() {} }),
    clearTimer: () => {},
    logger: () => {},
  });

  // Healthy tick
  await mgr.tick();
  assert.equal(mgr.status().healthy, true);
  assert.equal(restarts.length, 0);

  // First external failure: marks down, waits for confirmation
  probeOk = false;
  now += 20000;
  await mgr.tick();
  assert.equal(mgr.status().healthy, false);
  assert.equal(mgr.status().consecutiveFails, 1);
  assert.equal(restarts.length, 0);

  // Second consecutive external failure: triggers server restart for fresh ngrok connection
  now += 5000;
  await mgr.tick();
  assert.equal(restarts.length, 1);
  assert.match(restarts[0].reason, /external ngrok check failed 2x/);
});
