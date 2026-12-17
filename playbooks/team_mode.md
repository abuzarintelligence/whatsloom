# Team / Crew Mode Playbook (On-Demand)

Activated when the user runs `/use team`, sends `@team <task>`, or calls `team_status`.

## Lifecycle
1. **Planning**: Every agent receives the same goal. Use `team_message` to discuss scope, risks, and ownership before editing code.
2. **Hierarchy**: Agree on roles (`lead`, frontend, backend, QA, etc.) and record them with `team_hierarchy_set`.
3. **Plan + Todos**: Write the shared plan and atomic todo items with `team_plan_set` (switches phase to `executing`).
4. **Independent Execution**: Claim your task with `team_todo_claim(id)`. Respect file locks—if blocked by another agent, use `mutex_reply` / wait rather than overwriting.
5. **Memory & Progress**: Record key architecture decisions in `team_memory_add` and update task state with `team_todo_update`. State persists across server restarts in `data/crew_state.json`.
6. **Completion**: When every todo is `done` and verified, one agent (usually the lead) sends the final summary to WhatsApp and calls `team_complete`, which destroys the persisted crew state.
