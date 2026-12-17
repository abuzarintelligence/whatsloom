# Shared Skills, MCP & Plugins Playbook (On-Demand)

All agents share a single locked catalog under `data/skills.json`, `data/mcps.json`, and `data/plugins.json`.

## Progressive Disclosure Rules
- Call `catalog_list` first—it returns only compact names and descriptions.
- Call `catalog_expand(type, name)` **only** for the specific skill/MCP/plugin you actually need right now.
- Do not dump unused skill bodies into context.

## Attaching & Importing
- **Attach locally**: `catalog_attach(type="skill"|"mcp"|"plugin", entry={ name, description, ... })` makes it immediately available to every agent.
- **Import from GitHub (Claude format)**: `catalog_import_github(spec="owner/repo")` or a `https://github.com/owner/repo/tree/<branch>/<path>` URL.
  - Supports `.claude-plugin/plugin.json` + `skills/*/SKILL.md` + `commands/*.md` + `.mcp.json`
  - Supports standalone `SKILL.md` (repo or direct blob URL)
  - Supports standalone `.mcp.json`
