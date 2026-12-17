import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RecoveryManager } from '../src/recovery.js';
import { McpServer } from '../src/mcp.js';
import { buildConfig } from '../src/config.js';
import { createServer } from '../src/server.js';

test('RecoveryManager reconnects on failure and resets on recovery', async () => {
  let t = 1000;
  let healthy = false;
  let reconnects = 0;
  let restarted = false;

  const rm = new RecoveryManager({
    restartAfterMs: 5 * 60 * 1000,
    healthFailsBeforeReconnect: 2,
    probe: async () => healthy,
    reconnect: async () => { reconnects++; return 'retry'; },
    onRestart: async () => { restarted = true; },
    now: () => t,
    setTimer: () => ({ unref() {} }),
    clearTimer: () => {},
    logger: () => {},
  });

  await rm.tick(); // fail #1 (downSince = 1000)
  assert.equal(reconnects, 0);
  assert.equal(rm.status().healthy, false);

  t += 20000;
  await rm.tick(); // fail #2 -> reconnect #1
  assert.equal(reconnects, 1);
  assert.equal(restarted, false);

  healthy = true;
  t += 20000;
  await rm.tick(); // recovered
  assert.equal(rm.status().healthy, true);
  assert.equal(rm.status().reconnectAttempts, 0);
  assert.equal(restarted, false);
});

test('RecoveryManager triggers auto-restart after 5 minutes down', async () => {
  let t = 0;
  let restartReason = '';
  let restartCount = 0;

  const rm = new RecoveryManager({
    restartAfterMs: 5 * 60 * 1000,
    healthFailsBeforeReconnect: 2,
    probe: async () => false,
    reconnect: async () => 'retry',
    onRestart: async (reason, count) => { restartReason = reason; restartCount = count; },
    now: () => t,
    setTimer: () => ({ unref() {} }),
    clearTimer: () => {},
    logger: () => {},
  });

  await rm.tick(); // t=0 down
  t = 4 * 60 * 1000;
  await rm.tick(); // still under 5 min -> reconnect
  assert.equal(restartCount, 0);

  t = 5 * 60 * 1000 + 1;
  await rm.tick(); // exceeded 5 min -> restart!
  assert.equal(restartCount, 1);
  assert.match(restartReason, /down for/);
});

test('McpServer handles parallel requests sharing the same JSON-RPC id without collision', async () => {
  const srv = new McpServer({ name: 'test', version: '1.0.0' });
  srv.tool('slow', { input: { label: { type: 'string' }, ms: { type: 'number' } } }, async (a, ctx) => {
    await new Promise((r) => setTimeout(r, a.ms));
    return { text: `${a.label}:${ctx.signal.aborted}` };
  });

  const s1 = () => {}; s1._reqKey = 'req-a';
  const s2 = () => {}; s2._reqKey = 'req-b';
  const [r1, r2] = await Promise.all([
    srv.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'slow', arguments: { label: 'A', ms: 60 } } }, s1),
    srv.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'slow', arguments: { label: 'B', ms: 30 } } }, s2),
  ]);

  assert.equal(r1.result.content[0].text, 'A:false');
  assert.equal(r2.result.content[0].text, 'B:false');
  assert.equal(srv.inflight.size, 0);
  assert.equal(srv.idToKeys.size, 0);
});

test('multiple agents run claude_agent_run in parallel without interrupting each other', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-mcp-par-'));
  const cfg = buildConfig([]);
  cfg.whisper.enabled = false;
  cfg.workspace.initial = tmp;
  cfg.stateDir = path.join(tmp, '.state');

  const mockQuery = async function* ({ prompt }) {
    await new Promise((r) => setTimeout(r, 80));
    yield { type: 'result', session_id: `s-${prompt}`, result: `done:${prompt}`, total_cost_usd: 0.001, num_turns: 1, is_error: false };
  };
  const hub = createServer(cfg, { agentQueryFn: mockQuery });
  try {
    const a2 = hub.registry.create('claude');
    const rt1 = hub.runtimes.get('default');
    const rt2 = hub.runtimes.get(a2.name) || (() => { hub.handleCli('/list'); return hub.runtimes.get(a2.name); })();
    // Ensure second runtime exists via hub helper
    const r2 = rt2 || (hub.handleCli('/new claude2'), hub.runtimes.get('claude2'));

    const call = (rt, name, args) =>
      rt.mcp.tools.get(name).handler(args, { signal: new AbortController().signal, progress: () => {} });

    const [res1, res2] = await Promise.all([
      call(rt1, 'claude_agent_run', { prompt: 'task-default' }),
      call(r2, 'claude_agent_run', { prompt: 'task-claude' }),
    ]);

    assert.match(res1.text, /done:task-default/);
    assert.match(res2.text, /done:task-claude/);
  } finally {
    hub.cleanup();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
