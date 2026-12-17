import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function defaultState() {
  return {
    active: false,
    phase: 'idle', // idle | planning | executing | completed
    goal: '',
    plan: '',
    hierarchy: { lead: null, members: {} }, // members: { [name]: { role, reportsTo } }
    todos: [],     // { id, title, owner, status: 'pending'|'in_progress'|'done'|'blocked', notes, updatedAt }
    memories: [],  // { id, author, text, timestamp }
    messages: [],  // { id, from, to, text, timestamp }
    createdAt: null,
    updatedAt: null,
  };
}

/**
 * Persistent Multi-Agent Crew / Team Mode manager.
 * Survives server restarts via <dataDir>/crew_state.json and clears only
 * when a task completes (complete()) or the user explicitly resets it.
 */
export class CrewManager {
  constructor(dataDir, { notifyAgent = () => {} } = {}) {
    this.dataDir = dataDir;
    this.file = path.join(dataDir, 'crew_state.json');
    this.notifyAgent = notifyAgent;
    this.state = this._load();
  }

  _load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return { ...defaultState(), ...parsed };
    } catch {
      return defaultState();
    }
  }

  _save() {
    this.state.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const data = JSON.stringify(this.state, null, 2);
    const tmp = `${this.file}.tmp`;
    try {
      fs.writeFileSync(tmp, data, 'utf8');
      fs.renameSync(tmp, this.file);
    } catch {
      fs.writeFileSync(this.file, data, 'utf8');
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
    }
  }

  setActive(active) {
    this.state.active = Boolean(active);
    if (active && this.state.phase === 'idle') {
      this.state.phase = 'planning';
      this.state.createdAt = this.state.createdAt || new Date().toISOString();
    }
    this._save();
    return this.status();
  }

  startTask(goal, agentNames = []) {
    this.state.active = true;
    this.state.phase = 'planning';
    this.state.goal = String(goal || '').trim();
    this.state.createdAt = new Date().toISOString();
    this._save();

    for (const name of agentNames) {
      this.notifyAgent(
        name,
        `[TEAM MODE — PLANNING] Goal: "${this.state.goal}"\nTeam members: ${agentNames.join(', ')}.\nCoordinate with teammates using team_message, decide your hierarchy with team_hierarchy_set, and build the shared plan + todos with team_plan_set before starting independent work. (Load playbook_expand("team_mode") if needed.)`
      );
    }
    return this.status();
  }

  setPlan({ plan, todos, author }) {
    if (plan !== undefined) this.state.plan = String(plan);
    if (Array.isArray(todos)) {
      this.state.todos = todos.map((t, i) => ({
        id: t.id || `T${i + 1}`,
        title: String(t.title || t).trim(),
        owner: t.owner || null,
        status: t.status || 'pending',
        notes: t.notes || '',
        updatedAt: new Date().toISOString(),
      }));
    }
    this.state.phase = this.state.todos.length > 0 ? 'executing' : 'planning';
    this.addMemory(author || 'team', `Plan updated (${this.state.todos.length} todos). Phase: ${this.state.phase}.`);
    this._save();
    return this.status();
  }

  setHierarchy({ lead, members, author }) {
    if (lead !== undefined) this.state.hierarchy.lead = lead;
    if (members && typeof members === 'object') {
      this.state.hierarchy.members = { ...this.state.hierarchy.members, ...members };
    }
    this.addMemory(author || 'team', `Hierarchy updated (lead: ${this.state.hierarchy.lead || 'none'}).`);
    this._save();
    return this.state.hierarchy;
  }

  addTodo({ title, owner = null, notes = '' }) {
    const id = `T${this.state.todos.length + 1}`;
    const todo = { id, title: String(title).trim(), owner, status: 'pending', notes, updatedAt: new Date().toISOString() };
    this.state.todos.push(todo);
    if (this.state.phase === 'planning') this.state.phase = 'executing';
    this._save();
    return todo;
  }

  claimTodo(todoId, agentName) {
    const todo = this.state.todos.find((t) => t.id === todoId);
    if (!todo) throw new Error(`Todo "${todoId}" not found.`);
    if (todo.owner && todo.owner !== agentName) {
      throw new Error(`Todo "${todoId}" is already owned by "${todo.owner}". Coordinate via team_message first.`);
    }
    todo.owner = agentName;
    if (todo.status === 'pending') todo.status = 'in_progress';
    todo.updatedAt = new Date().toISOString();
    this._save();
    return todo;
  }

  updateTodo(todoId, { status, notes, owner }, agentName) {
    const todo = this.state.todos.find((t) => t.id === todoId);
    if (!todo) throw new Error(`Todo "${todoId}" not found.`);
    if (status) todo.status = status;
    if (notes !== undefined) todo.notes = String(notes);
    if (owner !== undefined) todo.owner = owner;
    todo.updatedAt = new Date().toISOString();
    this.addMemory(agentName || 'team', `Todo ${todo.id} -> ${todo.status}${notes ? `: ${notes}` : ''}`);
    this._save();
    return todo;
  }

  addMemory(author, text) {
    const mem = {
      id: crypto.randomBytes(3).toString('hex'),
      author,
      text: String(text).trim(),
      timestamp: new Date().toISOString(),
    };
    this.state.memories.push(mem);
    if (this.state.memories.length > 200) this.state.memories = this.state.memories.slice(-200);
    this._save();
    return mem;
  }

  postMessage({ from, to = 'all', text, recipients = [] }) {
    const msg = {
      id: crypto.randomBytes(3).toString('hex'),
      from,
      to,
      text: String(text || '').trim(),
      timestamp: new Date().toISOString(),
    };
    this.state.messages.push(msg);
    if (this.state.messages.length > 300) this.state.messages = this.state.messages.slice(-300);
    this._save();

    const targets = to === 'all' ? recipients.filter((r) => r !== from) : [to];
    for (const target of targets) {
      this.notifyAgent(target, `[TEAM MSG from ${from}${to === 'all' ? ' -> all' : ''}]: ${msg.text}`);
    }
    return { ok: true, id: msg.id, deliveredTo: targets };
  }

  status({ includeMessages = 15, includeMemories = 15 } = {}) {
    return {
      active: this.state.active,
      phase: this.state.phase,
      goal: this.state.goal,
      plan: this.state.plan,
      hierarchy: this.state.hierarchy,
      todos: this.state.todos,
      recentMemories: this.state.memories.slice(-includeMemories),
      recentMessages: this.state.messages.slice(-includeMessages),
      persistedFile: this.file,
    };
  }

  complete(summary = '') {
    const finalSummary = summary || `Completed "${this.state.goal}" (${this.state.todos.filter((t) => t.status === 'done').length}/${this.state.todos.length} todos done).`;
    this.reset();
    return { ok: true, cleared: true, summary: finalSummary };
  }

  reset() {
    this.state = defaultState();
    try {
      if (fs.existsSync(this.file)) fs.unlinkSync(this.file);
    } catch { /* ignore */ }
    return { ok: true, cleared: true };
  }
}
