import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SharedCatalog, parseFrontmatter, parseGitHubSpec } from '../src/catalog.js';
import { FileMutex } from '../src/file_mutex.js';
import { CrewManager } from '../src/crew.js';

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('parseFrontmatter and parseGitHubSpec parse Claude-format skills and GitHub URLs', () => {
  const { meta, body } = parseFrontmatter('---\nname: test-skill\ndescription: Does tests\n---\n# Body\nHello');
  assert.equal(meta.name, 'test-skill');
  assert.equal(meta.description, 'Does tests');
  assert.match(body, /# Body/);

  const p1 = parseGitHubSpec('https://github.com/anthropics/claude-plugins-official/tree/main/plugins/demo');
  assert.equal(p1.owner, 'anthropics');
  assert.equal(p1.repo, 'claude-plugins-official');
  assert.equal(p1.ref, 'main');
  assert.equal(p1.subpath, 'plugins/demo');

  const p2 = parseGitHubSpec('owner/my-skill');
  assert.equal(p2.owner, 'owner');
  assert.equal(p2.repo, 'my-skill');
});

test('SharedCatalog keeps list compact, expands on demand, persists JSON, and imports Claude GitHub plugins', async () => {
  const dir = tmpDir('wa-cat-');
  try {
    const mockFetch = async (url) => {
      const ok = (body) => ({
        ok: true,
        text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
        json: async () => body,
      });
      if (url.includes('api.github.com/repos/org/demo-plugin/contents/skills')) {
        return ok([{ type: 'dir', name: 'audit' }]);
      }
      if (url.includes('api.github.com/repos/org/demo-plugin/contents/commands')) {
        return ok([{ type: 'file', name: 'run-audit.md' }]);
      }
      if (url.includes('api.github.com/repos/org/demo-plugin')) {
        return ok({ default_branch: 'main' });
      }
      if (url.endsWith('.claude-plugin/plugin.json')) {
        return ok({ name: 'demo-plugin', version: '1.2.0', description: 'Demo Claude plugin' });
      }
      if (url.endsWith('.mcp.json')) {
        return ok({ mcpServers: { docs: { type: 'http', url: 'https://example.com/mcp' } } });
      }
      if (url.endsWith('skills/audit/SKILL.md')) {
        return ok('---\nname: audit\ndescription: Audits code\n---\nStep 1: inspect files.');
      }
      if (url.endsWith('commands/run-audit.md')) {
        return ok('---\nname: run-audit\ndescription: Runs audit\n---\nRun audit now.');
      }
      return { ok: false, text: async () => '', json: async () => null };
    };

    const cat = new SharedCatalog(dir, { fetchFn: mockFetch });
    const imported = await cat.importFromGitHub('org/demo-plugin', { attachedBy: 'gemini' });
    assert.equal(imported.ok, true);
    assert.equal(imported.imported, 'plugin');
    assert.deepEqual(imported.skills, ['demo-plugin:audit']);
    assert.deepEqual(imported.mcps, ['demo-plugin:docs']);
    assert.deepEqual(imported.commands, ['run-audit']);

    // Persisted JSON files exist
    assert.equal(fs.existsSync(path.join(dir, 'skills.json')), true);
    assert.equal(fs.existsSync(path.join(dir, 'mcps.json')), true);
    assert.equal(fs.existsSync(path.join(dir, 'plugins.json')), true);

    // Locked compact list omits full body
    const list = cat.list('all');
    assert.equal(list.skills[0].name, 'demo-plugin:audit');
    assert.equal(list.skills[0].body, undefined);

    // Expand on demand returns full body
    const full = cat.expand('skill', 'demo-plugin:audit');
    assert.match(full.body, /Step 1: inspect files/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FileMutex negotiates locks in natural language between agents A and B', () => {
  const inbox = { a: [], b: [] };
  const mutex = new FileMutex({
    notifyAgent: (target, msg) => inbox[target].push(msg),
  });

  const targetFile = path.join(os.tmpdir(), 'abc', 'src', 'api.js');
  const bLock = mutex.acquire(targetFile, 'b', { reason: 'updating backend route' });
  assert.equal(bLock.ok, true);

  // Agent A tries to write the same file
  const aTry = mutex.acquire(targetFile, 'a', { reason: 'wiring frontend fetch' });
  assert.equal(aTry.ok, false);
  assert.equal(aTry.holder, 'b');
  assert.match(aTry.message, /currently working on/i);
  assert.equal(inbox.b.length, 1);
  assert.match(inbox.b[0], /wants to access/i);
  assert.match(inbox.b[0], /When will you be free/i);

  // Agent B replies with ETA
  mutex.reply(aTry.requestId, 'b', 'Give me 2 minutes to finish the route.');
  assert.equal(inbox.a.length, 1);
  assert.match(inbox.a[0], /2 minutes/);

  // Agent B releases lock -> A is notified and can now acquire
  const rel = mutex.release(targetFile, 'b');
  assert.equal(rel.released, true);
  assert.equal(inbox.a.length, 2);
  assert.match(inbox.a[1], /released/i);
  assert.equal(mutex.acquire(targetFile, 'a', { reason: 'wiring frontend fetch' }).ok, true);
});

test('CrewManager persists plan/todos/hierarchy/memories across restart and destroys on complete', () => {
  const dir = tmpDir('wa-crew-');
  const inbox = { a: [], b: [], c: [] };
  const notify = (t, m) => inbox[t]?.push(m);

  try {
    const crew1 = new CrewManager(dir, { notifyAgent: notify });
    crew1.startTask('Build ABC dashboard', ['a', 'b', 'c']);
    assert.equal(inbox.a.length, 1);
    assert.equal(inbox.b.length, 1);
    assert.equal(inbox.c.length, 1);

    crew1.postMessage({ from: 'a', to: 'all', text: 'I can own frontend', recipients: ['a', 'b', 'c'] });
    crew1.setHierarchy({ lead: 'a', members: { a: { role: 'lead/frontend' }, b: { role: 'backend', reportsTo: 'a' }, c: { role: 'qa', reportsTo: 'a' } }, author: 'a' });
    crew1.setPlan({
      plan: '1. Backend API\n2. Frontend UI\n3. E2E test',
      todos: [{ title: 'Build API', owner: 'b' }, { title: 'Build UI', owner: 'a' }, { title: 'Run ui_test_run' }],
      author: 'a',
    });
    crew1.claimTodo('T3', 'c');
    crew1.updateTodo('T1', { status: 'done', notes: 'API ready' }, 'b');
    crew1.addMemory('a', 'Auth uses Bearer JWT');

    // Simulate server restart by constructing a new CrewManager on the same dir
    const crew2 = new CrewManager(dir, { notifyAgent: notify });
    const st = crew2.status();
    assert.equal(st.phase, 'executing');
    assert.equal(st.goal, 'Build ABC dashboard');
    assert.equal(st.hierarchy.lead, 'a');
    assert.equal(st.todos.length, 3);
    assert.equal(st.todos[0].status, 'done');
    assert.equal(st.todos[2].owner, 'c');
    assert.ok(st.recentMemories.some((m) => m.text.includes('Bearer JWT')));

    // Task completion destroys persisted state file
    const done = crew2.complete('All done');
    assert.equal(done.cleared, true);
    assert.equal(fs.existsSync(path.join(dir, 'crew_state.json')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
