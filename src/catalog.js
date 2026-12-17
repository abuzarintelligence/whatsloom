import fs from 'node:fs';
import path from 'node:path';

/**
 * Parses minimal YAML frontmatter (--- ... ---) from SKILL.md / command .md files.
 */
export function parseFrontmatter(markdown = '') {
  const text = String(markdown || '');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text.trim() };
  const meta = {};
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }
  return { meta, body: m[2].trim() };
}

/**
 * Parses GitHub repo/tree/blob URLs or owner/repo shorthand.
 */
export function parseGitHubSpec(spec = '') {
  const s = String(spec || '').trim().replace(/\.git$/i, '');
  if (!s) throw new Error('GitHub URL or owner/repo is required');

  const urlMatch = s.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)(?:\/(tree|blob)\/([^/]+)(?:\/(.*))?)?\/?$/i);
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2],
      kind: urlMatch[3] || 'repo',
      ref: urlMatch[4] || '',
      subpath: (urlMatch[5] || '').replace(/^\/+|\/+$/g, ''),
    };
  }

  const shortMatch = s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/(.*))?$/);
  if (shortMatch) {
    return {
      owner: shortMatch[1],
      repo: shortMatch[2],
      kind: 'repo',
      ref: '',
      subpath: (shortMatch[3] || '').replace(/^\/+|\/+$/g, ''),
    };
  }

  throw new Error(`Invalid GitHub spec "${spec}". Use owner/repo or a https://github.com/... URL.`);
}

function readJsonFile(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = JSON.stringify(data, null, 2);
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, file);
  } catch {
    fs.writeFileSync(file, text, 'utf8');
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
}

/**
 * Shared locked/on-demand catalog for skills, MCP servers, and Claude-style plugins.
 * Persists under <dataDir>/skills.json, <dataDir>/mcps.json, <dataDir>/plugins.json.
 * Only compact metadata (name + description + enabled) is returned by list();
 * full bodies/configs are expanded on demand via expand().
 */
export class SharedCatalog {
  constructor(dataDir, { fetchFn = globalThis.fetch } = {}) {
    this.dataDir = dataDir;
    this.fetchFn = fetchFn;
    this.files = {
      skill: path.join(dataDir, 'skills.json'),
      mcp: path.join(dataDir, 'mcps.json'),
      plugin: path.join(dataDir, 'plugins.json'),
    };
    this.state = {
      skill: readJsonFile(this.files.skill, { items: {} }),
      mcp: readJsonFile(this.files.mcp, { items: {} }),
      plugin: readJsonFile(this.files.plugin, { items: {} }),
    };
    for (const k of ['skill', 'mcp', 'plugin']) {
      if (!this.state[k] || typeof this.state[k].items !== 'object') {
        this.state[k] = { items: {} };
      }
    }
  }

  _save(type) {
    writeJsonFile(this.files[type], this.state[type]);
  }

  _normType(type) {
    const t = String(type || '').toLowerCase().replace(/s$/, '');
    if (!['skill', 'mcp', 'plugin'].includes(t)) {
      throw new Error(`Invalid catalog type "${type}". Use: skill | mcp | plugin.`);
    }
    return t;
  }

  /**
   * Compact locked catalog summary (does NOT dump full SKILL.md bodies or large configs).
   */
  list(type = 'all') {
    const types = type === 'all' ? ['skill', 'mcp', 'plugin'] : [this._normType(type)];
    const out = {};
    for (const t of types) {
      out[`${t}s`] = Object.values(this.state[t].items).map((item) => ({
        name: item.name,
        description: item.description || '',
        source: item.source || 'local',
        attachedBy: item.attachedBy || 'system',
        enabled: item.enabled !== false,
        ...(t === 'plugin' ? {
          version: item.version || '',
          skillCount: (item.skills || []).length,
          mcpCount: Object.keys(item.mcpServers || {}).length,
          commandCount: (item.commands || []).length,
        } : {}),
        ...(t === 'mcp' ? { transport: item.transport || (item.url ? 'http' : 'stdio') } : {}),
      }));
    }
    return out;
  }

  /**
   * On-demand expansion of one skill, MCP server, or plugin.
   */
  expand(type, name) {
    const t = this._normType(type);
    const key = String(name || '').trim();
    const item = this.state[t].items[key];
    if (!item) {
      throw new Error(`${t} "${key}" not found in shared catalog. Use catalog_list first.`);
    }
    return item;
  }

  /**
   * Attaches (creates or updates) a skill, MCP definition, or plugin in the shared catalog.
   */
  attach(type, entry, attachedBy = 'user') {
    const t = this._normType(type);
    const name = String(entry?.name || '').trim();
    if (!name) throw new Error('`name` is required to attach a catalog item.');

    const record = {
      ...entry,
      name,
      description: String(entry.description || '').trim(),
      enabled: entry.enabled !== false,
      attachedBy,
      source: entry.source || 'local',
      updatedAt: new Date().toISOString(),
    };
    this.state[t].items[name] = record;
    this._save(t);
    return {
      ok: true,
      type: t,
      name,
      file: this.files[t],
      sharedAcrossAllAgents: true,
    };
  }

  remove(type, name) {
    const t = this._normType(type);
    const key = String(name || '').trim();
    if (!this.state[t].items[key]) {
      throw new Error(`${t} "${key}" not found in shared catalog.`);
    }
    delete this.state[t].items[key];
    this._save(t);
    return { ok: true, removed: key, type: t };
  }

  /**
   * Imports a Claude-compatible skill (SKILL.md) or plugin (.claude-plugin/plugin.json,
   * skills/*\/SKILL.md, commands/*.md, .mcp.json) directly from GitHub into data/*.json.
   */
  async importFromGitHub(spec, { attachedBy = 'agent', githubToken = process.env.GITHUB_TOKEN || '' } = {}) {
    if (typeof this.fetchFn !== 'function') {
      throw new Error('fetch is not available in this runtime.');
    }
    const parsed = parseGitHubSpec(spec);
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'whatsapp-workspace-mcp',
      ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
    };

    const fetchJson = async (url) => {
      const res = await this.fetchFn(url, { headers });
      if (!res.ok) return null;
      return res.json();
    };
    const fetchText = async (url) => {
      const res = await this.fetchFn(url, { headers });
      if (!res.ok) return null;
      return res.text();
    };

    const rawBase = async (ref) => `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${ref}`;
    let ref = parsed.ref;
    if (!ref) {
      const repoMeta = await fetchJson(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`);
      ref = repoMeta?.default_branch || 'main';
    }
    const base = await rawBase(ref);
    const prefix = parsed.subpath ? `${parsed.subpath}/` : '';

    // Case 1: Direct SKILL.md blob URL
    if (parsed.kind === 'blob' && /SKILL\.md$/i.test(parsed.subpath)) {
      const md = await fetchText(`${base}/${parsed.subpath}`);
      if (!md) throw new Error(`Could not fetch SKILL.md from ${spec}`);
      const { meta, body } = parseFrontmatter(md);
      const name = meta.name || path.basename(path.dirname(parsed.subpath)) || parsed.repo;
      this.attach('skill', {
        name,
        description: meta.description || '',
        body,
        source: `github:${parsed.owner}/${parsed.repo}/${parsed.subpath}`,
      }, attachedBy);
      return { ok: true, imported: 'skill', name, source: spec };
    }

    // Case 2: Try Claude plugin manifest (.claude-plugin/plugin.json)
    const pluginJsonText = await fetchText(`${base}/${prefix}.claude-plugin/plugin.json`);
    const mcpJsonText = await fetchText(`${base}/${prefix}.mcp.json`);
    const rootSkillMd = await fetchText(`${base}/${prefix}SKILL.md`);

    if (pluginJsonText) {
      const manifest = JSON.parse(pluginJsonText);
      const pluginName = manifest.name || path.basename(parsed.subpath || parsed.repo);
      let mcpServers = {};
      if (mcpJsonText) {
        try {
          const parsedMcp = JSON.parse(mcpJsonText);
          mcpServers = parsedMcp.mcpServers || parsedMcp;
        } catch { /* ignore invalid .mcp.json */ }
      }
      if (manifest.mcpServers && typeof manifest.mcpServers === 'object' && !Array.isArray(manifest.mcpServers)) {
        mcpServers = { ...mcpServers, ...manifest.mcpServers };
      }

      // Discover skills/*/SKILL.md and commands/*.md via GitHub contents API
      const importedSkills = [];
      const skillsDir = await fetchJson(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${prefix}skills?ref=${encodeURIComponent(ref)}`);
      if (Array.isArray(skillsDir)) {
        for (const entry of skillsDir) {
          if (entry.type !== 'dir') continue;
          const md = await fetchText(`${base}/${prefix}skills/${entry.name}/SKILL.md`);
          if (!md) continue;
          const { meta, body } = parseFrontmatter(md);
          const skillName = `${pluginName}:${meta.name || entry.name}`;
          this.attach('skill', {
            name: skillName,
            description: meta.description || '',
            body,
            plugin: pluginName,
            source: `github:${parsed.owner}/${parsed.repo}/${prefix}skills/${entry.name}/SKILL.md`,
          }, attachedBy);
          importedSkills.push(skillName);
        }
      }

      const importedCommands = [];
      const cmdsDir = await fetchJson(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${prefix}commands?ref=${encodeURIComponent(ref)}`);
      if (Array.isArray(cmdsDir)) {
        for (const entry of cmdsDir) {
          if (entry.type !== 'file' || !entry.name.endsWith('.md')) continue;
          const md = await fetchText(`${base}/${prefix}commands/${entry.name}`);
          if (!md) continue;
          const { meta, body } = parseFrontmatter(md);
          importedCommands.push({
            name: meta.name || entry.name.replace(/\.md$/i, ''),
            description: meta.description || '',
            body,
          });
        }
      }

      // Also register plugin MCP servers in shared mcps.json
      const registeredMcps = [];
      for (const [mName, mCfg] of Object.entries(mcpServers)) {
        const fullMcpName = `${pluginName}:${mName}`;
        this.attach('mcp', {
          name: fullMcpName,
          description: `MCP server from plugin ${pluginName}`,
          ...mCfg,
          plugin: pluginName,
          source: `github:${parsed.owner}/${parsed.repo}/${prefix}.mcp.json`,
        }, attachedBy);
        registeredMcps.push(fullMcpName);
      }

      this.attach('plugin', {
        name: pluginName,
        displayName: manifest.displayName || pluginName,
        version: manifest.version || '',
        description: manifest.description || '',
        author: manifest.author || null,
        license: manifest.license || '',
        skills: importedSkills,
        commands: importedCommands,
        mcpServers,
        source: `github:${parsed.owner}/${parsed.repo}${parsed.subpath ? '/' + parsed.subpath : ''}`,
      }, attachedBy);

      return {
        ok: true,
        imported: 'plugin',
        name: pluginName,
        skills: importedSkills,
        mcps: registeredMcps,
        commands: importedCommands.map((c) => c.name),
      };
    }

    // Case 3: Folder with SKILL.md (standalone skill repo/subfolder)
    if (rootSkillMd) {
      const { meta, body } = parseFrontmatter(rootSkillMd);
      const name = meta.name || path.basename(parsed.subpath || parsed.repo);
      this.attach('skill', {
        name,
        description: meta.description || '',
        body,
        source: `github:${parsed.owner}/${parsed.repo}${parsed.subpath ? '/' + parsed.subpath : ''}`,
      }, attachedBy);
      return { ok: true, imported: 'skill', name, source: spec };
    }

    // Case 4: Repo with only .mcp.json
    if (mcpJsonText) {
      const parsedMcp = JSON.parse(mcpJsonText);
      const servers = parsedMcp.mcpServers || parsedMcp;
      const names = [];
      for (const [mName, mCfg] of Object.entries(servers)) {
        this.attach('mcp', {
          name: mName,
          description: mCfg.description || `Imported from ${parsed.owner}/${parsed.repo}`,
          ...mCfg,
          source: `github:${parsed.owner}/${parsed.repo}/${prefix}.mcp.json`,
        }, attachedBy);
        names.push(mName);
      }
      return { ok: true, imported: 'mcp', names, source: spec };
    }

    throw new Error(
      `No Claude plugin manifest (.claude-plugin/plugin.json), SKILL.md, or .mcp.json found at ${spec}`
    );
  }
}
