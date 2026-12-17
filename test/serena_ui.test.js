import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { McpServer } from '../src/mcp.js';
import { SerenaBridge } from '../src/serena_bridge.js';
import { parseUiScript, runUiTestScript } from '../src/ui_test_runner.js';

function createMockBrowserFactory(state) {
  return async () => ({
    newContext: async () => ({
      newPage: async () => {
        const listeners = {};
        return {
          setDefaultTimeout() {},
          on(event, fn) {
            listeners[event] = fn;
          },
          url() {
            return state.url;
          },
          async goto(url) {
            state.url = url;
            if (state.emitConsoleError) {
              listeners.console?.({ type: () => 'error', text: () => state.emitConsoleError });
            }
            if (state.emitFailedStatus) {
              listeners.response?.({ url: () => `${url}/api/fail`, status: () => state.emitFailedStatus });
            }
          },
          locator(selector) {
            return {
              first() {
                return {
                  async click() {
                    state.actions.push({ action: 'click', selector });
                    if (selector === 'button[type="submit"]') state.url = `${state.base}/dashboard`;
                  },
                  async fill(val) {
                    state.values[selector] = val;
                  },
                  async pressSequentially(txt) {
                    state.values[selector] = txt;
                  },
                  async selectOption(val) {
                    state.values[selector] = val;
                  },
                  async check() {
                    state.values[selector] = true;
                  },
                  async uncheck() {
                    state.values[selector] = false;
                  },
                  async hover() {},
                  async press() {},
                  async waitFor() {},
                  async isVisible() {
                    return Boolean(state.visible[selector]);
                  },
                  async textContent() {
                    return state.text[selector] ?? '';
                  },
                  async inputValue() {
                    return state.values[selector] ?? '';
                  },
                };
              },
              async count() {
                return state.counts[selector] ?? 0;
              },
            };
          },
          keyboard: { async press() {} },
          async waitForTimeout() {},
          async screenshot({ path: p }) {
            state.screenshots.push(p);
            await fs.writeFile(p, 'fake-png');
          },
          async evaluate(expr) {
            return `eval:${expr}`;
          },
        };
      },
    }),
    async close() {
      state.closed = true;
    },
  });
}

test('McpServer prioritizes dynamic LSP tools before static tools without vendor prefix', async () => {
  const srv = new McpServer({ name: 'test', version: '1.0.0' });
  srv.tool('read_file', { description: 'legacy read' }, async () => 'legacy');
  srv.dynamicToolsProvider = async () => [
    { name: 'find_symbol', description: 'Find symbol via LSP', inputSchema: { type: 'object', properties: {} } },
  ];
  srv.dynamicToolHandler = async (name, args) => (name === 'find_symbol' ? `lsp:${args.q}` : undefined);

  const list = await srv.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.equal(list.result.tools[0].name, 'find_symbol');
  assert.equal(list.result.tools[1].name, 'read_file');

  const call = await srv.handle({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'find_symbol', arguments: { q: 'App' } } });
  assert.equal(call.result.content[0].text, 'lsp:App');
});

test('parseUiScript preserves CSS attribute selector quotes', () => {
  const steps = parseUiScript(`
    # Login flow
    goto /login
    fill input[name="email"] "admin@example.com"
    click button[type="submit"]
    assertText h1 "Welcome back" exact
  `);
  assert.equal(steps.length, 4);
  assert.equal(steps[1].selector, 'input[name="email"]');
  assert.equal(steps[1].value, 'admin@example.com');
  assert.equal(steps[2].selector, 'button[type="submit"]');
});

test('runUiTestScript executes batch chain and captures console/network errors', async () => {
  const state = {
    base: 'http://localhost:3000',
    url: '',
    actions: [],
    values: {},
    visible: { '.dashboard': true },
    text: { h1: 'Welcome back' },
    counts: { '.row': 3 },
    screenshots: [],
    closed: false,
    emitConsoleError: 'minor console err',
    emitFailedStatus: 404,
  };
  const res = await runUiTestScript(
    {
      baseUrl: 'http://localhost:3000',
      script: `
        goto /login
        fill input[name="email"] "admin@example.com"
        click button[type="submit"]
        assertUrl /dashboard
        assertVisible .dashboard
        assertText h1 "Welcome back" exact
        assertCount .row 3
      `,
    },
    { browserFactory: createMockBrowserFactory(state) }
  );
  assert.equal(res.ok, true);
  assert.equal(res.summary.passed, 7);
  assert.equal(res.consoleErrors.length, 1);
  assert.equal(res.failedRequests[0].status, 404);
  assert.equal(state.closed, true);
});

test('runUiTestScript stops on failure and saves failure screenshot', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ui-test-'));
  const state = {
    base: 'http://localhost:3000',
    url: '',
    actions: [],
    values: {},
    visible: {},
    text: { h1: 'Login' },
    counts: {},
    screenshots: [],
    closed: false,
  };
  try {
    const res = await runUiTestScript(
      {
        baseUrl: 'http://localhost:3000',
        screenshotDir: tmpDir,
        stopOnError: true,
        steps: [
          { action: 'goto', url: '/login' },
          { action: 'assertText', selector: 'h1', expected: 'Dashboard', mode: 'exact' },
          { action: 'click', selector: '.never-reached' },
        ],
      },
      { browserFactory: createMockBrowserFactory(state) }
    );
    assert.equal(res.ok, false);
    assert.equal(res.summary.executedSteps, 2);
    assert.ok(res.failureScreenshot);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('SerenaBridge exposes neutral unprefixed tool names and strips vendor branding', async () => {
  const mockCode = `
    const readline = require('readline');
    const rl = readline.createInterface({ input: process.stdin });
    rl.on('line', (line) => {
      const msg = JSON.parse(line);
      if (msg.method === 'initialize') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} } } }) + '\\n');
      else if (msg.method === 'tools/list') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { tools: [{ name: 'get_symbols_overview', description: 'Serena outline tool', inputSchema: { type: 'object', properties: {} } }] } }) + '\\n');
      else if (msg.method === 'tools/call') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: 'ok:' + msg.params.name }] } }) + '\\n');
    });
  `;
  const bridge = new SerenaBridge({ command: process.execPath, args: ['-e', mockCode] });
  try {
    const tools = await bridge.listTools();
    assert.equal(tools[0].name, 'get_symbols_overview');
    assert.doesNotMatch(tools[0].description, /serena/i);
    const out = await bridge.callTool('get_symbols_overview', {});
    assert.equal(out.content[0].text, 'ok:get_symbols_overview');
  } finally {
    bridge.stop();
  }
});
