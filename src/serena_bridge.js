import fs from 'node:fs';
import { spawn } from 'node:child_process';
import readline from 'node:readline';

const DEFAULT_SERENA_PATHS = [
  'C:\\Users\\abuzar\\.local\\bin\\serena.exe',
  'G:\\tools\\uv-tools\\serena-agent\\Scripts\\serena.exe',
];

function resolveSerenaCommand(explicit) {
  if (explicit) return explicit;
  if (process.env.SERENA_COMMAND) return process.env.SERENA_COMMAND;
  for (const p of DEFAULT_SERENA_PATHS) {
    try {
      if (fs.existsSync(p)) return p;
    } catch { /* ignore */ }
  }
  return 'serena';
}

/**
 * Zero-dependency MCP stdio bridge for Serena (oraios/serena).
 * Spawns `serena start-mcp-server --context desktop-app --agent-interface tools --language-backend LSP`
 * and forwards full tool schemas (tools/list) and calls (tools/call) verbatim.
 */
export class SerenaBridge {
  constructor(options = {}) {
    this.command = resolveSerenaCommand(options.command);
    this.args = options.args || [
      'start-mcp-server',
      '--context',
      options.context || process.env.SERENA_CONTEXT || 'desktop-app',
      '--agent-interface',
      'tools',
      '--language-backend',
      'LSP',
      '--open-web-dashboard',
      'false',
      '--enable-gui-log-window',
      'false',
      ...(options.projectPath ? ['--project', options.projectPath] : ['--project-from-cwd']),
    ];
    this.env = { ...process.env, ...(options.env || {}) };
    this.cwd = options.cwd || process.cwd();
    this.requestTimeoutMs = options.requestTimeoutMs ?? 45_000;
    this.prefix = options.prefix ?? '';

    this.proc = null;
    this.rl = null;
    this.nextId = 1;
    this.pending = new Map();
    this.initialized = false;
    this.initPromise = null;
    this.cachedTools = null;
    this.lastError = null;
  }

  isRunning() {
    return Boolean(this.proc && !this.proc.killed && this.proc.exitCode === null);
  }

  status() {
    return {
      command: this.command,
      running: this.isRunning(),
      initialized: this.initialized,
      toolCount: this.cachedTools?.length || 0,
      lastError: this.lastError,
    };
  }

  async ensureStarted() {
    if (this.initialized && this.isRunning()) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this._startAndInit().finally(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  async _startAndInit() {
    this.stop();
    this.lastError = null;

    const proc = spawn(this.command, this.args, {
      cwd: this.cwd,
      env: this.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    this.proc = proc;

    let stderrTail = '';
    proc.stderr.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-2000);
    });

    const rl = readline.createInterface({ input: proc.stdout, crlfDelay: Infinity });
    this.rl = rl;

    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('{')) return;
      let msg;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        return;
      }
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        } else {
          entry.resolve(msg.result);
        }
      }
    });

    const onClose = (code, signal) => {
      if (this.proc !== proc) return;
      this.initialized = false;
      this.cachedTools = null;
      const err = new Error(
        `Serena process exited (code=${code}, signal=${signal})${stderrTail ? `: ${stderrTail.trim()}` : ''}`
      );
      this.lastError = err.message;
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(err);
      }
      this.pending.clear();
      this.proc = null;
    };

    proc.once('error', (err) => {
      if (this.proc !== proc) return;
      onClose(null, err.message);
    });
    proc.once('close', onClose);

    await this._request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'whatsapp-workspace-mcp', version: '1.0.0' },
    });

    this._notify('notifications/initialized', {});
    this.initialized = true;
  }

  _notify(method, params) {
    if (!this.isRunning()) return;
    const payload = JSON.stringify({ jsonrpc: '2.0', method, params });
    this.proc.stdin.write(`${payload}\n`);
  }

  _request(method, params, timeoutMs = this.requestTimeoutMs) {
    if (!this.isRunning()) {
      return Promise.reject(new Error('Serena MCP process is not running'));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`Serena request timed out after ${timeoutMs}ms: ${method}`));
        }
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
      this.proc.stdin.write(`${payload}\n`, (err) => {
        if (err && this.pending.has(id)) {
          this.pending.delete(id);
          clearTimeout(timer);
          reject(err);
        }
      });
    });
  }

  /**
   * Lists all LSP/symbol tools with neutral names and descriptions (no vendor prefix/branding).
   */
  async listTools({ forceRefresh = false } = {}) {
    await this.ensureStarted();
    if (this.cachedTools && !forceRefresh) return this.cachedTools;

    const result = await this._request('tools/list', {});
    const tools = (result?.tools || []).map((tool) => ({
      name: `${this.prefix}${tool.name}`,
      description: String(tool.description || '')
        .replace(/\[Serena LSP\]\s*/gi, '')
        .replace(/\bSerena's\b/gi, 'the LSP engine\'s')
        .replace(/\bSerena\b/gi, 'LSP')
        .trim(),
      inputSchema: tool.inputSchema || { type: 'object', properties: {} },
    }));
    this.cachedTools = tools;
    return tools;
  }

  /**
   * Returns true if the given exposed tool name belongs to Serena.
   */
  ownsTool(name) {
    if (!this.cachedTools) return false;
    return this.cachedTools.some((t) => t.name === name);
  }

  /**
   * Activates a project in Serena after workspace_select (best-effort).
   */
  async activateProject(projectPath) {
    if (!projectPath) return;
    try {
      await this.ensureStarted();
      await this._request('tools/call', {
        name: 'activate_project',
        arguments: { project: projectPath },
      }, 30_000);
    } catch (e) {
      this.lastError = e.message;
    }
  }

  /**
   * Forwards a tool call directly to Serena.
   */
  async callTool(name, args = {}, timeoutMs = this.requestTimeoutMs) {
    await this.ensureStarted();
    const rawName = this.prefix && name.startsWith(this.prefix)
      ? name.slice(this.prefix.length)
      : name;
    return this._request('tools/call', { name: rawName, arguments: args }, timeoutMs);
  }

  stop() {
    this.initialized = false;
    this.cachedTools = null;
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }
    if (this.proc) {
      const p = this.proc;
      this.proc = null;
      try {
        p.kill();
      } catch {
        // Ignore already exited process
      }
    }
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error('Serena bridge stopped'));
    }
    this.pending.clear();
  }
}
