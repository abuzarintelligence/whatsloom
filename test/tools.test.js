import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildConfig } from '../src/config.js';
import { createServer } from '../src/server.js';

function setupWorkspace(agentQueryFn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-mcp-ci-'));
  const cfg = buildConfig([]);
  cfg.whisper.enabled = false;
  cfg.workspace.initial = tmp;
  cfg.stateDir = path.join(tmp, '.state');
  const hub = createServer(cfg, { agentQueryFn });
  const mcp = hub.runtimes.get('default').mcp;
  const call = (name, args = {}) =>
    mcp.tools.get(name).handler(args, { signal: new AbortController().signal, progress: () => {} });
  const cleanup = () => {
    hub.cleanup();
    fs.rmSync(tmp, { recursive: true, force: true });
  };
  return { tmp, mcp, call, cleanup };
}

test('legacy coding tools are replaced by claude-agent-sdk tools', () => {
  const { mcp, cleanup } = setupWorkspace();
  try {
    const removed = [
      'read_file', 'write_file', 'edit_file', 'change_lines', 'delete_file', 'move_file',
      'list_directory', 'search_files', 'grep_search', 'find_definition',
      'execute_command', 'command_output', 'command_input', 'command_kill', 'command_list',
    ];
    for (const name of removed) {
      assert.equal(mcp.tools.has(name), false, `expected legacy tool "${name}" to be removed`);
    }
    const added = ['claude_agent_run', 'claude_agent_status', 'claude_agent_stop', 'claude_agent_list'];
    for (const name of added) {
      assert.equal(mcp.tools.has(name), true, `expected new tool "${name}" to be registered`);
    }
    assert.equal(mcp.tools.has('whatsapp_send'), true);
    assert.equal(mcp.tools.has('workspace_select'), true);
  } finally {
    cleanup();
  }
});

test('claude_agent_run executes via SDK, tracks session/cost, and supports listing', async () => {
  let seen = null;
  const mockQuery = async function* ({ prompt, options }) {
    seen = { prompt, options };
    yield { type: 'assistant', session_id: 'sess-123', message: { content: [{ type: 'text', text: 'Inspecting files' }] } };
    yield { type: 'result', session_id: 'sess-123', result: 'All checks passed.', total_cost_usd: 0.0125, num_turns: 2, is_error: false };
  };
  const { tmp, call, cleanup } = setupWorkspace(mockQuery);
  try {
    const res = await call('claude_agent_run', { prompt: 'Fix the bug', max_turns: 8 });
    assert.equal(res.isError, false);
    assert.match(res.text, /job #1 \(completed\)/);
    assert.match(res.text, /session: sess-123/);
    assert.match(res.text, /cost: \$0\.0125/);
    assert.match(res.text, /All checks passed\./);
    assert.equal(seen.options.cwd, tmp);
    assert.equal(seen.options.maxTurns, 8);
    assert.equal(seen.options.allowedTools, undefined); // omit => all built-in tools available

    const listRes = await call('claude_agent_list');
    assert.equal(listRes.json.length, 1);
    assert.equal(listRes.json[0].status, 'completed');
    assert.equal(listRes.json[0].sessionId, 'sess-123');
  } finally {
    cleanup();
  }
});

test('claude_agent_run background mode + claude_agent_stop aborts cleanly', async () => {
  const mockQuery = async function* ({ options }) {
    await new Promise((_, reject) => {
      options.abortController.signal.addEventListener('abort', () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        reject(e);
      });
    });
  };
  const { call, cleanup } = setupWorkspace(mockQuery);
  try {
    const start = await call('claude_agent_run', { prompt: 'Long job', background: true });
    assert.match(start, /Started Claude Agent job #1/);

    const stop = await call('claude_agent_stop', { id: 1 });
    assert.match(stop, /Aborted job #1/);

    const status = await call('claude_agent_status', { id: 1 });
    assert.match(status.text, /job #1 \(aborted\)/);
  } finally {
    cleanup();
  }
});

test('claude_agent_run surfaces SDK errors without crashing server', async () => {
  const mockQuery = async function* () {
    yield { type: 'result', session_id: 'sess-err', result: 'API error', is_error: true, num_turns: 1 };
  };
  const { call, cleanup } = setupWorkspace(mockQuery);
  try {
    const res = await call('claude_agent_run', { prompt: 'Fail please' });
    assert.equal(res.isError, true);
    assert.match(res.text, /job #1 \(error\)/);
    assert.match(res.text, /API error/);
  } finally {
    cleanup();
  }
});
