<div align="center">

<img src="./assets/hero-banner.png" alt="WhatsLoom — Remote-control Cursor, Windsurf, VS Code, Cline, Claude, Gemini, ChatGPT, or any MCP-compatible coding agent from one WhatsApp chat" width="100%" />

# WhatsLoom

**Text or send a voice note on WhatsApp—your local AI coding crew edits files, navigates LSP symbols, runs tests, and replies in its own voice, 100% free.**

Zero-dependency MCP server built on Meta's official WhatsApp Agent Platform API (`/agent/v1`). Remote-control *any* MCP-compatible coding tool (Cursor, Windsurf, VS Code Copilot, Cline, Roo Code, Zed, Claude Code, Claude Desktop, Gemini CLI, OpenAI Codex, ChatGPT, and more) from one WhatsApp chat—with two-way built-in voice, multi-agent `@mentions`, persistent Crew/Team orchestration, LSP semantic code tools, batch UI testing, a shared on-demand Skills/MCP/Plugin catalog, and a never-terminating watchdog loop.

[![CI](https://github.com/abuzarintelligence/whatsloom/actions/workflows/ci.yml/badge.svg)](https://github.com/abuzarintelligence/whatsloom/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.17-339933.svg)](./package.json)
[![Dependencies](https://img.shields.io/badge/npm%20dependencies-0-brightgreen.svg)](./package.json)

[What's New in v1.1](#whats-new-in-v11) · [Demos & Video](#live-workflows-cursor-ide-agents--multi-model-chat) · [Case Study](#case-study-code-locally-directly-from-the-gemini-web-app) · [Screenshots](#see-it-in-action-authentic-whatsapp-interface) · [Supported Clients](#supported-mcp-clients-not-limited-to-these) · [Comparison](#how-does-whatsloom-compare-to-other-whatsapp-mcp-servers) · [Quick Start](#how-do-i-set-up-whatsloom) · [Crew & Team Mode](#how-does-multi-agent-orchestration--crew-mode-work) · [Voice Notes](#talk-to-your-code--100-free-two-way-voice)

> **Shipping code from your phone while away from your desk?** Star this repository to bookmark it and help other developers discover it.

</div>

## What is `WhatsLoom`?

**`WhatsLoom`** (npm package: `whatsloom`) is a standard-compliant, zero-dependency Node.js (≥18.17) **Model Context Protocol (MCP) server** that turns a single WhatsApp chat into a remote command center for AI coding agents running on your computer.

Because it implements the open **MCP specification** over both **stdio** and **Streamable HTTP**, it is **not restricted to Claude, Gemini, or ChatGPT**. You can connect **any MCP-compatible IDE, CLI, desktop app, or custom agent**—including **Cursor, Windsurf, VS Code (GitHub Copilot MCP), Cline, Roo Code, Zed, Claude Code, Claude Desktop, Gemini CLI, OpenAI Codex CLI, ChatGPT, Claude.ai**, or your own bespoke agent—and run several of them side-by-side in the same WhatsApp chat as a coordinated crew.

Unlike unofficial WhatsApp Web libraries that risk account bans and expire QR sessions every ~20 days, `WhatsLoom` uses **Meta's official WhatsApp Agent Platform API (`/agent/v1`)** over long-polling—requiring **no webhooks, no QR re-scanning, no WhatsApp Business approval, and zero npm runtime dependencies**.

### Key Highlights

- **Protocol-first, client-agnostic MCP:** Works with **any MCP client** (local `stdio` or remote Streamable HTTP). Not locked to any single AI provider or editor.
- **Official API, zero ban risk:** Connects via Meta's native WhatsApp Agent Platform API (`Settings → Agents`), not unofficial linked-device scraping.
- **Zero npm dependencies:** Pure Node.js ES Modules (≥18.17). Even `ngrok` v3 is downloaded locally into `./vendor/ngrok/` on demand—nothing global is installed.
- **Multi-agent orchestration & Crew Mode:** Run `@cursor`, `@windsurf`, `@cline`, `@claude`, `@gemini`, `@chatgpt`, or any custom-named agent simultaneously on separate `/mcp/<token>` endpoints. Switch into persistent collaborative planning with `/use team` or `@team`.
- **Automatic internal file locking:** Overlapping writes across parallel agents are detected automatically at the server layer—no extra tool schemas or tokens wasted. When another agent is actively editing a file, the requesting agent gets a clear natural-language notice and coordinates handoff via `team_message`.
- **It listens and talks back — 100% free:** Hold the mic in WhatsApp and just talk—WhatsLoom listens locally, gets the job done, and replies right back in its own natural voice with zero paid voice APIs or subscriptions.
- **Never-terminating, zero-token idle loop:** `whatsapp_wait_for_message` blocks cleanly for up to 12 hours with MCP heartbeats (burning zero polling tokens) and sends a watchdog alert if an agent exits unexpectedly.

## What's New in v1.1

- **Semantic LSP Code Tools:** Native Language Server Protocol bridge exposes symbol lookup, references, declarations, diagnostics, symbol-level edits, and safe renames across your workspace alongside standard file/search tools.
- **Batch UI Selector-Chain Testing (`ui_test_run`):** Execute structured JSON `steps` or a line-based selector DSL in a single headless browser session, capturing per-step timing, console/page errors, HTTP `>= 400` responses, and automatic failure screenshots.
- **Shared On-Demand Skills, MCP & Plugin Catalog:** Store reusable skills, MCP server entries, and plugins in `data/*.json` (gitignored per user). Agents browse compact metadata with `catalog_list`, expand full instructions on demand with `catalog_expand`, attach new entries with `catalog_attach`, and import Claude-compatible GitHub repos (`.claude-plugin/plugin.json`, `skills/*/SKILL.md`, `commands/*.md`, `.mcp.json`) via `catalog_import_github`.
- **Persistent Crew / Team Mode:** Use `/use team` or `@team <message>` to dispatch a shared goal to every connected agent. Agents communicate via `team_message`, agree on a plan and hierarchy (`team_plan_set`, `team_hierarchy_set`), claim/update todos independently (`team_todo_claim`, `team_todo_update`), and persist shared decisions (`team_memory_add`) across restarts in `data/crew_state.json` until `team_complete` or `/team reset`.
- **On-Demand Playbooks (`playbook_expand`):** Detailed workflow guides (`team_mode`, `skills_plugins`, `mutex_protocol`) stay tucked away until an agent actually needs them—keeping idle context lean.
- **Auto-Recovery, SSE Keepalives & Outbound Serialization:** Built-in recovery (`src/recovery.js`), 10-second SSE keepalives with safe disconnect cleanup, tuned HTTP keep-alive timeouts (`115s`/`120s`), and serialized outbound message queuing keep long-running multi-agent sessions connected cleanly across tunnels.
- **Parallel Media & Binary Upload / Inspection (`upload_files`, `write_binary_file`, `read_binary_file`, `view_image`):** Upload or download images, PDFs, audio, and archives in parallel with automatic CPU/RAM-aware concurrency throttling, export binaries in byte-ranged chunks, or inspect workspace images directly as MCP image content blocks.

## Supported MCP Clients (Not Limited to These)

Because `WhatsLoom` speaks standard MCP (`stdio` + Streamable HTTP), **any MCP-compatible tool works out of the box**. Popular tested setups include (but are not limited to):

| Category | Compatible Tools & Clients | Transport |
| :--- | :--- | :--- |
| **AI Code Editors & IDEs** | **Cursor**, **Windsurf**, **VS Code (GitHub Copilot MCP)**, **Zed**, **JetBrains AI / MCP plugins** | Local `stdio` or Streamable HTTP |
| **IDE Coding Extensions** | **Cline**, **Roo Code**, **Continue**, **Kilo Code** | Local `stdio` or Streamable HTTP |
| **Terminal Coding CLIs** | **Claude Code**, **Gemini CLI**, **OpenAI Codex CLI**, **OpenCode**, **Aider (MCP)** | Local `stdio` |
| **Desktop & Web AI Apps** | **Gemini Web (`gemini.google.com`)**, **Claude Desktop**, **Claude.ai (Custom Connectors)**, **ChatGPT (MCP Connectors)**, **Any custom MCP host** | `stdio` or Streamable HTTP + `ngrok` |

## See It in Action: Authentic WhatsApp Interface

Every interaction stays inside your native WhatsApp chat—with blue read receipts, voice note waveforms, prefixed replies from whichever coding tool or AI model you connected (`[cursor] :`, `[windsurf] :`, `[cline] :`, `[claude] :`, `[gemini] :`, `[chatgpt] :`), instant slash commands, and native PDF/document cards.

<table>
  <tr>
    <td align="center" width="50%">
      <strong>1. Cursor, Windsurf &amp; Cline in WhatsApp</strong><br />
      <sub>IDE coding agents refactoring code, updating Tailwind, running Jest, and replying by voice</sub><br /><br />
      <img src="./assets/whatsapp-cursor-coding-tools.png" alt="WhatsApp Dark Mode screenshot showing user messaging @cursor, @windsurf, and @cline to refactor a checkout hook, update Tailwind dark mode tokens, and add Jest snapshots, with Cursor replying with test results and a voice note" width="82%" />
    </td>
    <td align="center" width="50%">
      <strong>2. Multi-Model Chat (<code>@claude @gemini @chatgpt</code>)</strong><br />
      <sub>Parallel updates from multiple AI models in one WhatsApp thread</sub><br /><br />
      <img src="./assets/whatsapp-multi-agent.png" alt="WhatsApp Dark Mode screenshot showing user messaging @claude @gemini @chatgpt in one chat and receiving live status updates prefixed [claude], [gemini], and [chatgpt]" width="82%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>3. Two-Way Voice Notes (100% Free)</strong><br />
      <sub>Speak instructions on the go; receive text progress &amp; spoken replies</sub><br /><br />
      <img src="./assets/whatsapp-voice-notes.png" alt="WhatsApp Dark Mode screenshot showing user sending a 0:14 voice message and receiving text progress and a 0:09 voice note reply" width="82%" />
    </td>
    <td align="center" width="50%">
      <strong>4. Slash Commands &amp; Instant File Transfer</strong><br />
      <sub><code>/agents</code>, <code>/get</code> PDF delivery, and live <code>/status</code></sub><br /><br />
      <img src="./assets/whatsapp-files-commands.png" alt="WhatsApp Dark Mode screenshot showing /agents list, /get docs/security-audit.pdf downloading a PDF document card, and /status output" width="82%" />
    </td>
  </tr>
</table>

## Live Workflows: Cursor, IDE Agents & Multi-Model Chat

Watch how a single WhatsApp message dispatches parallel work across your connected MCP tools—whether that's **Cursor + Windsurf + Claude + Gemini** or **Claude + Gemini + ChatGPT**—streams live updates, and finishes with a spoken voice summary:

<table>
  <tr>
    <td align="center" width="50%">
      <strong>IDE &amp; Multi-Tool Workflow (<code>@cursor @windsurf @claude @gemini</code>)</strong><br />
      <sub><a href="./assets/demo-cursor-multi-tool.mp4">Download / Watch HD MP4 Video</a></sub><br /><br />
      <img src="./assets/demo-cursor-multi-tool.gif" alt="Animated WhatsApp demo showing @cursor, @windsurf, @claude, and @gemini preparing a PR in parallel and sending a voice wrap-up" width="340" />
    </td>
    <td align="center" width="50%">
      <strong>Multi-Model Release Workflow (<code>@claude @gemini @chatgpt</code>)</strong><br />
      <sub>Parallel backend, UI, and E2E test dispatch from one chat</sub><br /><br />
      <img src="./assets/demo-multi-agent-workflow.gif" alt="Animated WhatsApp demo showing @claude, @gemini, and @chatgpt receiving a release task, streaming live progress updates, and sending a voice summary" width="340" />
    </td>
  </tr>
</table>

## Case Study: Code Locally Directly from the Gemini Web App

You do not even need a local IDE open to ship code. By connecting `WhatsLoom` over Streamable HTTP (`ngrok`) to the **Gemini web app (`gemini.google.com`)**, Gemini gains full access to your local repositories, file-editing tools, LSP symbol navigation, UI test runner, and terminal—while streaming real-time progress and test results back to WhatsApp.

<div align="center">
  <img src="./assets/gemini-web-coding-case-study.jpg" alt="Gemini web app connected to WhatsLoom inspecting saas-billing workspace, patching a Stripe webhook idempotency handler with PostgreSQL advisory locks, running Jest integration tests (42/42 passed), and streaming the summary to WhatsApp" width="100%" />
</div>

In the session above, a single prompt inside the Gemini web interface triggers `WhatsLoom` to inspect `src/billing/webhook.ts`, patch the Stripe webhook idempotency handler with PostgreSQL advisory locks, execute the local Jest integration suite (`42/42 passed`), and deliver the summary directly to WhatsApp.

## How Does `WhatsLoom` Compare to Other WhatsApp MCP Servers?

Most WhatsApp MCP servers are built to read personal chat history via unofficial WhatsApp Web bridges. `WhatsLoom` is purpose-built to **remote-control local coding workspaces, terminals, LSP symbol engines, UI test runners, and multi-agent coding crews safely**.

| Feature | `WhatsLoom` (This Repo) | Unofficial Linked-Device Libraries | WhatsApp Business Cloud API MCPs | Mobile SSH / Termux |
| :--- | :---: | :---: | :---: | :---: |
| **Underlying API** | **Official Meta Agent Platform (`/agent/v1`)** | Unofficial WhatsApp Web bridge | Meta Business Cloud API | SSH / VPN |
| **Account Ban Risk** | **None** (official API) | **Yes** (violates WA ToS) | None | None |
| **QR Re-Scan Every ~20 Days** | **Never** | Required periodically | Never | N/A |
| **Runtime Dependencies** | **Node.js >= 18.17 only (0 npm deps)** | Heavy runtimes / native deps | Business verification + fees | VPN + keys + tmux |
| **MCP Clients Supported** | **Any MCP client (`stdio` + Streamable HTTP)** | Mostly local `stdio` only | Remote HTTP | N/A |
| **Multi-Agent + Crew Mode** | **Built-in routing, `/use team`, persistent plans** | Single client | Single client | Manual panes |
| **LSP Symbols & Batch UI Tests** | **Built-in LSP bridge + `ui_test_run`** | None | None | Manual CLI |
| **Shared Skills/MCP/Plugin Catalog** | **Locked `data/*.json` + GitHub import** | None | None | None |
| **Two-Way Voice Notes** | **100% free — listens & replies in its own voice** | Optional / external setup | Usually text/templates | None |
| **Never-Terminating Keep-Alive Loop** | **Up to 12h+ zero-token blocking wait** | None | None | Drops on mobile switch |

## Architecture: How `WhatsLoom` Works

```mermaid
flowchart LR
    U["You on WhatsApp\n(Text, Voice Notes, Images, /commands)"] <-->|"Long-Poll /agent/v1\n(No Webhook Needed)"| WA["Meta WhatsApp Agent\nPlatform API"]
    WA <-->|"GET /updates · POST /messages"| CORE["WhatsLoom\n(Zero-Dependency Node.js)"]

    subgraph LocalWorker ["Built-In Voice (100% Free — Nothing Paid)"]
        FW["Listens to Your Voice\n(Voice Message -> Understood)"]
        TTS["Replies in Its Own Voice\n(Spoken Answer -> Voice Note)"]
    end

    CORE <--> LocalWorker

    subgraph Transports ["Any MCP Client (stdio & Streamable HTTP + ngrok)"]
        A1["Cursor / Windsurf / Cline\n/mcp/<token-1>"]
        A2["Claude Code / Desktop\n/mcp/<token-2>"]
        A3["Gemini / ChatGPT / Codex / Custom\n/mcp/<token-3>"]
    end

    CORE <-->|"@cursor · /use cursor · /use team"| A1
    CORE <-->|"@claude · /use claude · /use team"| A2
    CORE <-->|"@gemini · @chatgpt · @team"| A3

    CORE <--> STATE["Local Per-User State (gitignored)\ndata/crew_state.json · data/skills.json · mcps.json · plugins.json"]
    A1 & A2 & A3 <--> WS["Local Workspaces (Any Drive)\nFiles · Internal File Locks · LSP · UI Tests · Terminal"]
```

## How Do I Set Up `WhatsLoom`?

### Prerequisites

- **Node.js ≥ 18.17** (`node -v`)
- A **WhatsApp Agent Platform API key** (created directly inside the WhatsApp app—no Meta Business account required)
- *(Optional, for remote connectors or multi-agent HTTP)* A free **ngrok authtoken**
- *(Optional, for voice notes)* Local Python voice environment (100% free, zero paid API keys)
- *(Optional, for `ui_test_run`)* Playwright + Chromium installed in your environment

### Step 1: Clone & Install

```bash
git clone https://github.com/abuzarintelligence/whatsloom.git
cd whatsloom
npm install
```

> **Zero-dependency note:** `package.json` has **0 runtime dependencies**. Running `npm install` only downloads a project-local `ngrok` v3 binary into `./vendor/ngrok/` via `postinstall`. Nothing is installed globally.

### Step 2: Configure `.env` & Run Doctor

```bash
cp .env.example .env
```

Edit `.env` and add your WhatsApp Agent API key:

```env
# WhatsApp → Settings → Agents → Create an agent → Chat info → API key
WHATSAPP_AGENT_TOKEN=your_whatsapp_agent_api_key_here

# Optional: for remote Streamable HTTP + ngrok mode (multi-agent hub, claude.ai, ChatGPT, remote IDEs)
NGROK_AUTHTOKEN=your_ngrok_authtoken_here
NGROK_DOMAIN=your-optional-static-domain.ngrok-free.app
```

Verify your setup immediately:

```bash
npm run doctor
```

### Step 3: Verify Yourself as Creator

Open your new agent's chat in WhatsApp and **send any message once** (for example, `hi`). Meta's WhatsApp Agent Platform automatically verifies you as the creator so only your account can control your local machine.

### Step 4: Connect Any MCP Client

Pick your IDE, CLI, or web client below (or connect any other MCP host using the same `stdio` command or Streamable HTTP URL):

#### 1. Cursor (`.cursor/mcp.json` or `~/.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "whatsloom": {
      "command": "node",
      "args": ["/absolute/path/to/whatsloom/bin/cli.js"]
    }
  }
}
```

#### 2. Windsurf (`~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "whatsloom": {
      "command": "node",
      "args": ["/absolute/path/to/whatsloom/bin/cli.js"]
    }
  }
}
```

#### 3. VS Code — GitHub Copilot MCP (`.vscode/mcp.json`)

```json
{
  "servers": {
    "whatsloom": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/whatsloom/bin/cli.js"]
    }
  }
}
```

#### 4. Cline / Roo Code (`cline_mcp_settings.json`)

```json
{
  "mcpServers": {
    "whatsloom": {
      "command": "node",
      "args": ["/absolute/path/to/whatsloom/bin/cli.js"],
      "disabled": false
    }
  }
}
```

#### 5. Zed (`settings.json`)

```json
{
  "context_servers": {
    "whatsloom": {
      "command": {
        "path": "node",
        "args": ["/absolute/path/to/whatsloom/bin/cli.js"]
      }
    }
  }
}
```

#### 6. Claude Code (CLI — User or Local Scope)

```bash
# Add globally for all your projects (recommended)
claude mcp add --scope user whatsloom -- node /absolute/path/to/whatsloom/bin/cli.js

# Or add to current repo only
claude mcp add --scope local whatsloom -- node /absolute/path/to/whatsloom/bin/cli.js
```

> **Context-window tip for Claude Code users:** Run `/mcp` inside Claude Code at any time to check connection health or temporarily toggle the server off when you are back at your desk so tool schemas don't consume context unnecessarily.

#### 7. Claude Desktop (`claude_desktop_config.json`) & Gemini CLI (`~/.gemini/settings.json`)

```json
{
  "mcpServers": {
    "whatsloom": {
      "command": "node",
      "args": ["/absolute/path/to/whatsloom/bin/cli.js"]
    }
  }
}
```

#### 8. OpenAI Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.whatsloom]
command = "node"
args = ["/absolute/path/to/whatsloom/bin/cli.js"]
```

#### 9. Remote Streamable HTTP + `ngrok` (`claude.ai`, ChatGPT, or Multi-Agent Hub)

Start the interactive multi-agent hub with automatic `ngrok` tunneling:

```bash
npm run dev
```

Copy the printed private Streamable HTTP endpoint:

```text
https://<your-tunnel>.ngrok-free.app/mcp/<your-secret-token>
```

Paste that URL into **Cursor / Windsurf (URL mode)**, **claude.ai Custom Connectors**, **ChatGPT MCP Connectors**, or any remote Streamable HTTP MCP client.

#### 10. Self-Hosted Docker (`docker compose`)

```bash
cp .env.example .env
# Add WHATSAPP_AGENT_TOKEN to .env, then start:
HOST_WORKSPACE_DIR=/path/to/your/projects docker compose up -d
```

The Streamable HTTP MCP endpoint will be available at `http://localhost:8765/mcp/<your-secret-token>`.

### Step 5: Start the Never-Ending Watchdog Session

Paste this standby prompt into your AI coding agent (or trigger the built-in MCP prompt `whatsapp_session`, or type `/prompt` inside `npm run dev` to copy it to your clipboard):

```text
Call `playbook`, read it completely, then start the WhatsApp watchdog loop.
```

Your agent will message you on WhatsApp: `ready in <workspace>. What should I do?` and stay online waiting for your instructions.

## How Does Multi-Agent Orchestration & Crew Mode Work?

`WhatsLoom` lets you connect **multiple independent coding tools and AI models inside one WhatsApp chat**—for example, **Cursor** for frontend refactoring, **Windsurf** or **Cline** for tests, **Claude** for backend APIs, **Gemini** for docs, or **any custom-named MCP client**. Each agent gets its own secret `/mcp/<token>` URL, private message inbox, active workspace pointer, background process table, and job timer.

### 1. Create Named Agent Endpoints (`npm run dev`)

Use the interactive REPL commands in your terminal while `npm run dev` is running:

| Terminal Command | What It Does |
| :--- | :--- |
| `/new <name>` | Creates a new named agent (e.g. `/new cursor`, `/new windsurf`, `/new claude`, `/new gemini`, `/new chatgpt`), generates a unique `/mcp/<token>` URL, and copies it to your clipboard. |
| `/prompt [name]` | Copies the complete standby prompt (`playbook` + infinite watchdog loop) for that agent to your clipboard. |
| `/url [name]` | Copies an agent's MCP URL to your clipboard. |
| `/list` or `/agents` | Lists all registered agents, their active status, and their URLs. |
| `/use <name>` | Sets which agent receives untagged WhatsApp messages by default. |
| `/use team` | Enables Crew/Team mode so untagged messages go to all connected agents as a coordinated crew. |
| `/rm <name>` | Removes an agent and immediately revokes its MCP URL. |

Agents and tokens persist in `<STATE_DIR>/agents.json` across restarts. Set `NGROK_DOMAIN` in `.env` so your saved MCP URLs never change when you restart.

### 2. Route Messages & Coordinate as a Crew

- **Inline `@mentions` (active agent stays unchanged):**
  - `@cursor refactor hooks/useCheckout.ts and fix TypeScript strict errors`
  - `@windsurf @cline update Tailwind dark tokens and regenerate Jest snapshots`
  - `@claude @gemini @chatgpt review the API, update docs, and run E2E specs`
  - `@all give me a 2-line status update on your current tasks`
- **Crew / Team Mode (`/use team` or `@team <goal>`):**
  - All connected agents receive the same brief and coordinate over `team_message` until they lock in a shared plan (`team_plan_set`) and hierarchy (`team_hierarchy_set`).
  - Agents claim and update their own todos (`team_todo_claim`, `team_todo_update`), persist key architectural decisions (`team_memory_add`), and work in parallel.
  - Overlapping edits to the same file are automatically intercepted by internal file locking—no extra lock tools needed. The waiting agent sees a natural-language notice, and the holder receives a `[FILE LOCK REQUEST]` asking when it will be free so they can reply via `team_message`.
  - Crew state persists across server restarts in `data/crew_state.json` (gitignored) and is cleared only on `team_complete` or `/team reset`.
- **Automatic sender tagging:** Every outgoing agent message is automatically prefixed (`[cursor] :`, `[windsurf] :`, `[claude] :`, `[gemini] :`, etc.) so you always know which tool is reporting back.

## Crew Mode, MCP Servers, Agent Skills & Plugins: How Everything Works Together

Modern AI coding setups fail in two opposite ways: either every agent starts blind (missing repo conventions and reusable workflows), or every server dumps dozens of giant tool schemas and markdown instructions into the system prompt—wasting tokens and degrading accuracy.

`WhatsLoom` solves both with **progressive disclosure** across four complementary layers:

| Layer | What It Gives Agents | Context / Token Cost | Discovery in `WhatsLoom` | Storage (gitignored) |
| :--- | :--- | :--- | :--- | :--- |
| **Crew (Multi-Agent Team)** | Shared goal, role hierarchy, todo claiming, shared memory, automatic internal file locking | Lean—only active crew state is checked on demand | `/use team`, `@team`, `team_status` | `data/crew_state.json` |
| **MCP Servers** | Live standardized tool access (files, terminal, LSP symbols, UI tests, external APIs) over `stdio` or Streamable HTTP | Schemas loaded per connected server; extra entries stay locked in catalog | `catalog_list` → `catalog_expand` | `data/mcps.json` |
| **Agent Skills (`SKILL.md`)** | Reusable workflows, playbooks, scripts, and domain know-how loaded only when relevant | **Minimal**—compact name/description metadata until expanded | `catalog_list` → `catalog_expand` / `playbook_expand` | `data/skills.json` |
| **Plugins** | Versioned bundles combining skills (`skills/*/SKILL.md`), slash commands (`commands/*.md`), and MCP configs (`.mcp.json`) | **Minimal**—imported into the shared locked catalog, expanded per task | `catalog_import_github` → `catalog_expand` | `data/plugins.json` |

### Shared Skills, MCP & Plugin Catalog (Claude-Compatible)

Every connected agent—whether Cursor, Claude Code, Gemini, Windsurf, or a custom MCP client—shares the **same locked catalog** under `data/` (`skills.json`, `mcps.json`, `plugins.json`, all gitignored per user):

- **`catalog_list`** returns compact metadata only (name, type, short description, source) so idle context stays tiny.
- **`catalog_expand`** loads the full `SKILL.md` body, command instructions, or MCP server config strictly when a task needs it.
- **`catalog_attach`** lets you—or any agent—publish a new skill, MCP entry, or plugin to the shared catalog so the whole crew can reuse it immediately.
- **`catalog_import_github`** imports Claude-compatible GitHub repositories following the standard layout (`.claude-plugin/plugin.json`, `skills/<name>/SKILL.md`, `commands/*.md`, `.mcp.json`) directly into `data/*.json`.
- **`catalog_remove`** cleanly removes entries from the shared catalog.

### Why Separate Crew Mode, Skills, MCP & Plugins?

- **Use Agent Skills (`SKILL.md`)** for repeatable *know-how* (testing checklists, release procedures, code-style rules) that requires no running server.
- **Use MCP Servers** for governed *live access* to files, terminals, browsers, databases, and LSP symbol engines across any AI client.
- **Use Plugins** to share and install a complete *bundle* (skills + commands + MCP definitions) from a single GitHub repository across your entire team.
- **Use Crew Mode (`/use team` / `@team`)** whenever a task spans multiple specialties—frontend, backend, tests, docs—so agents coordinate their own plan, hierarchy, and file edits safely without stepping on each other.

## Talk to Your Code — 100% Free Two-Way Voice

No need to type long prompts on a tiny phone keyboard. Just hold the microphone button in WhatsApp and speak—**WhatsLoom** listens to your voice message, understands what you need, and can even reply back in its own natural voice. **Everything is 100% free—nothing is paid, and no extra voice subscriptions or API keys are required.**

### When You Speak (It Listens)
1. Send a voice note in WhatsApp just like you're talking to a teammate (works in English, Urdu, and dozens of other languages).
2. The server automatically listens to your audio in parallel chunks right on your machine and hands your words straight to the agent—fast, private, and completely free.

### When It Replies (Its Own Voice)
- For code, diffs, and logs, the agent sends clean text. When you're walking, driving, or ask for a quick verbal update, it switches to **its own built-in voice** and sends you a WhatsApp voice note.
- Two built-in modes:
  1. Standalone voice note: `whatsapp_send_voice({ text: "The build is green and all 48 tests passed." })`
  2. Inline mixed text + voice in `whatsapp_send`:
     ```text
     The fix is deployed. [voice]The fix is deployed and all forty-eight tests are green.[/voice] Changed: src/auth.ts, test/auth.test.ts
     ```
- Pick any voice personality via `WA_TTS_VOICE` in `.env` (e.g., `en-US-GuyNeural`, `en-GB-RyanNeural`, `ur-PK-AsadNeural`, `ur-PK-UzmaNeural`).

## WhatsApp Slash Commands Reference

Slash commands are handled **instantly by the server**, even while an AI agent is busy compiling or running a long test suite:

| Command | Description |
| :--- | :--- |
| `/help` | Shows all available WhatsApp slash commands and `@mention` syntax. |
| `/status` | Reports active workspace, remaining job time, running background processes, and queued messages. |
| `/agents` | Lists all registered agents and highlights which one is currently active (`▶`). |
| `/use <name \| number \| team>` | Switches the active agent (or enables Crew/Team mode with `team`). |
| `/team on \| off \| status \| reset` | Toggles Crew/Team mode, inspects active plan/todos, or clears persisted crew state. |
| `@team <msg>` | Dispatches a shared task to all connected agents in Crew/Team mode. |
| `@<agent> <msg>` | Routes a message to one or more specific agents (`@cursor @claude …`) without switching the active agent. |
| `@all <msg>` | Broadcasts a message to every connected agent simultaneously. |
| `/get <file \| folder \| glob>` | Sends a file, glob match (`docs/**/*.pdf`), or auto-zipped folder from your workspace directly to WhatsApp. |
| `/ws list` | Lists recently used workspaces (numbered for one-tap switching). |
| `/ws find <query>` | Scans your home directory and every drive/volume for matching project folders. |
| `/ws use <n \| path \| name>` | Switches the active workspace and notifies the agent. |
| `/ws info` | Displays the current workspace path, detected project types, and git branch. |
| `/job <hours>` | Extends the keep-alive session timer (e.g., `/job 12`). |
| `/stop` | Gracefully ends the current job loop so the agent can terminate cleanly. |

## Complete MCP Tool Reference

`WhatsLoom` organizes its capabilities into clean, modular categories—plus dynamic **LSP semantic code tools** exposed automatically when the language server bridge is active, **1 MCP resource** (`playbook://index`), and **1 MCP prompt** (`whatsapp_session`):

| Category | Tools | Purpose |
| :--- | :--- | :--- |
| **Playbooks & Session** | `playbook`, `playbook_expand`, `server_status`, `job_extend` | Load core operating rules (`PLAYBOOK.md`), expand specialized playbooks on demand (`team_mode`, `skills_plugins`, `mutex_protocol`), inspect server/LSP/recovery health, extend session hours. |
| **Workspace Discovery** | `workspace_list_drives`, `workspace_find`, `workspace_select`, `workspace_info` | Scan every local drive for repos (`git`, `package.json`, `Cargo.toml`, `go.mod`, etc.) and switch projects dynamically. |
| **File Operations** | `read_file`, `write_file`, `write_binary_file`, `read_binary_file`, `upload_files`, `view_image`, `edit_file`, `change_lines`, `delete_file`, `move_file`, `list_directory` | Progressive anti-bloat reading (`outline`, `head_tail`, `info`, line ranges), atomic multi-edits, CRLF-aware patching, CPU/RAM-aware parallel uploads, direct MCP image inspection, and automatic internal cross-agent file locking. |
| **Code Search & LSP** | `search_files`, `grep_search`, `find_definition` + dynamic LSP symbol tools | Paginated glob/regex search plus semantic symbol lookup, references, diagnostics, and symbol-level edits across your project. |
| **UI Testing** | `ui_test_run` | Run multi-step selector-chain Playwright tests in one session with step timings, console/page/HTTP error capture, and automatic failure screenshots. |
| **Terminal & Processes** | `execute_command`, `command_output`, `command_input`, `command_kill`, `command_list` | Run builds/tests with live WhatsApp tail streaming (`notify: true`), manage background dev servers, and answer interactive stdin prompts. |
| **Crew / Team Mode** | `team_status`, `team_message`, `team_hierarchy_set`, `team_plan_set`, `team_todo_claim`, `team_todo_update`, `team_memory_add`, `team_complete` | Persistent multi-agent planning, role hierarchy, todo claiming, shared memory, and clean teardown across restarts. |
| **Shared Catalog** | `catalog_list`, `catalog_expand`, `catalog_attach`, `catalog_import_github`, `catalog_remove` | Shared locked `data/*.json` registry for skills, MCP entries, and Claude-compatible GitHub plugins—expanded strictly on demand. |
| **WhatsApp Messaging** | `whatsapp_send`, `whatsapp_send_voice`, `whatsapp_progress`, `whatsapp_send_file`, `whatsapp_typing`, `whatsapp_check_messages`, `whatsapp_wait_for_message`, `whatsapp_status` | Send text/voice/files (up to 16 MB, auto-zipping folders), throttle progress updates to Meta's 12 msg/min limit, and run the zero-token blocking watchdog loop. |

## Environment Variables Reference

All settings live in `.env` (see [`.env.example`](./.env.example) for full inline documentation):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `WHATSAPP_AGENT_TOKEN` | *(required)* | API key from WhatsApp → Settings → Agents → Create agent → Chat info → API key. |
| `WHATSAPP_ALLOWED_USERS` | *(creator only)* | Optional comma-separated extra sender IDs allowed to message the agent. |
| `WHATSAPP_ANNOUNCE_START` | `true` | Sends an online announcement on startup once creator is verified. |
| `WHATSAPP_PROGRESS_MIN_INTERVAL` | `15` | Minimum seconds between `whatsapp_progress` updates (respects Meta's 12 msg/min cap). |
| `WHATSAPP_MEDIA_ENABLED` | `true` | Automatically downloads incoming WhatsApp images/documents into `<workspace>/.whatsapp-inbox/`. |
| `NGROK_AUTHTOKEN` | *(optional)* | ngrok v3 authtoken for remote Streamable HTTP mode (`npm run dev` / `npm run start:ngrok`). |
| `NGROK_DOMAIN` | *(optional)* | Reserved static ngrok domain so saved multi-agent MCP URLs survive restarts. |
| `MCP_HTTP_PORT` / `MCP_HTTP_HOST` | `8765` / `127.0.0.1` | Local bind address for Streamable HTTP transport. |
| `MCP_AUTH_TOKEN` | *(auto-generated)* | Secret bearer/path token protecting the default `/mcp/<token>` endpoint. |
| `WORKSPACE_DIR` | *(none)* | Optional startup workspace path (switchable any time via `/ws use`). |
| `FS_SCOPE` | `workspace` | Restricts file tools strictly inside the selected workspace (`workspace` or `any`). |
| `COMMAND_TIMEOUT_SECONDS` | `600` | Seconds before a foreground command automatically transitions to background mode. |
| `JOB_DEFAULT_HOURS` | `12` | Default duration of a keep-alive watchdog session. |
| `WAIT_DEFAULT_SECONDS` | `3600` | Default blocking window for `whatsapp_wait_for_message` (max `43200`). |
| `WATCHDOG_IDLE_MINUTES` | `5` | Warns you on WhatsApp if your message sits unread because an agent exited or stalled. |
| `WHISPER_ENABLED` | `true` | Enables 100% free local voice-message listening for incoming WhatsApp voice notes. |
| `WHISPER_MODEL` / `WHISPER_DEVICE` | `base` / `cpu` | Voice recognition model size (`tiny`, `base`, `small`, `medium`, `large-v3`) and compute device. |
| `WA_TTS_VOICE` | `en-US-GuyNeural` | Built-in voice personality used when the agent replies with a voice note (100% free). |
| `AGENT_LIST_ON_MESSAGE` | `true` | Appends compact live-agent status when 2+ agents are registered. |

## Security, Privacy & Trust Model

- **Creator-only access control:** Only the verified WhatsApp creator (and explicitly listed `WHATSAPP_ALLOWED_USERS`) can send messages to the server. Unrecognized senders are ignored.
- **Per-user state gitignored by default:** `.env`, `data/*.json` (crew plans, shared memory, attached catalogs), local LSP cache directories, `screenshots/`, and `test-results/` are ignored in `.gitignore` so sensitive per-user state is never accidentally committed.
- **Zero-trust secret refusal:** `whatsapp_send_file` and `/get` strictly block `.env`, `.env.*`, `id_rsa`, `id_ed25519`, `*.pem`, `*.pfx`, `secrets.json`, `.npmrc`, `.netrc`, and `.git-credentials`.
- **Workspace sandboxing:** By default (`FS_SCOPE=workspace`), all file reads, writes, edits, moves, and deletes are confined to the active workspace root.
- **Shell command denylist:** Destructive patterns (`rm -rf /`, `format`, `mkfs`, fork bombs) are rejected at the server layer via `COMMAND_DENYLIST`.
- **Encryption notice:** Per Meta's WhatsApp Agent Platform design, chats with WhatsApp Agents are **not end-to-end encrypted**. Never paste secrets, tokens, or `.env` contents into WhatsApp.
- **Single-poller enforcement:** Only one running process may poll a given WhatsApp Agent API key at a time.

## Troubleshooting & Diagnostics

Run `npm run doctor` first to validate Node.js, `.env`, WhatsApp token, ngrok, and Python voice worker status.

| Symptom / Error | Cause | Fix |
| :--- | :--- | :--- |
| `auth error` in `whatsapp_status` | Expired or revoked WhatsApp Agent API key | Regenerate the key in WhatsApp → Settings → Agents → your agent → Chat info → API key, update `.env`, and restart. |
| `recipient unknown` or `queued` | Creator hasn't messaged the agent chat yet | Send any message (e.g. `hi`) to the agent chat on WhatsApp once. Queued messages deliver automatically afterward. |
| `poll conflict` | Two processes are polling the same `WHATSAPP_AGENT_TOKEN` | Stop the other running `whatsloom` instance; only one poller per agent key is allowed. |
| MCP client times out during wait | Client enforces a short tool-call timeout | Lower `WAIT_MIN_SECONDS` and `WAIT_DEFAULT_SECONDS` in `.env` (e.g., `120`). The agent will loop automatically on `"no_message"`. |
| Voice notes not working | Python voice environment not found | Set `WHISPER_CONDA_ENV` or `WHISPER_PYTHON` in `.env`, or set `WHISPER_ENABLED=false` for text-only mode. |
| File locked by another agent | Two agents tried editing the same file simultaneously | Check the automatic `[FILE LOCK REQUEST]` message; coordinate via `team_message` until the active agent finishes its edit. |

## Frequently Asked Questions

### Is `WhatsLoom` limited to Claude, Gemini, or ChatGPT?
No. It is a standard **Model Context Protocol (MCP)** server supporting both `stdio` and Streamable HTTP. You can connect **any MCP-compatible tool**—including **Cursor, Windsurf, VS Code (GitHub Copilot MCP), Cline, Roo Code, Zed, Claude Code, Claude Desktop, Gemini CLI, OpenAI Codex CLI, ChatGPT**, or your own custom MCP client.

### Will `WhatsLoom` get my WhatsApp number banned?
No. Unlike unofficial libraries that emulate WhatsApp Web, `WhatsLoom` connects exclusively to **Meta's official WhatsApp Agent Platform API (`/agent/v1`)** using the API key generated inside WhatsApp Settings.

### How does it work without webhooks or a public server?
It uses **long polling** (`GET /agent/v1/updates`) against Meta's API, so local `stdio` setups require zero inbound ports or webhooks. The optional built-in `ngrok` tunnel is only needed if you connect remote cloud AI clients or multiple HTTP agents.

### Can I run Cursor, Windsurf, Claude, and Gemini together as a crew?
Yes. Run `npm run dev`, create separate endpoints with `/new cursor`, `/new windsurf`, `/new claude`, `/new gemini` (or any names you choose), and attach each client to its own URL. Route tasks inline with `@cursor`, `@windsurf`, `@claude`, `@all`, or switch to coordinated planning with `/use team` or `@team`.

### Are voice messages and voice replies really 100% free?
Yes—completely free, with nothing paid. It listens to your incoming voice messages right on your own machine and replies in its own natural voice without any paid API keys, credits, or subscriptions.

### Does the never-terminating watchdog loop burn LLM tokens while idle?
No. `whatsapp_wait_for_message` blocks inside a single MCP tool call (up to 1–12 hours) while sending lightweight MCP progress heartbeats every 10 seconds. The LLM only wakes up and consumes tokens when you actually send a message.

## Contributing & License

Contributions, issues, and pull requests are welcome!

- Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) for local setup, zero-dependency rules, and PR guidelines.
- Review [`ROADMAP.md`](./ROADMAP.md) for planned milestones and project scope.
- Read [`PLAYBOOK.md`](./PLAYBOOK.md) before modifying agent prompts or tools.
- Participation is governed by our [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
- See [`CHANGELOG.md`](./CHANGELOG.md) for release history.

Licensed under the **MIT License** — see [`LICENSE`](./LICENSE) for details.
