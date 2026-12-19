<div align="center">

<img src="./assets/hero-banner.png" alt="WhatsLoom WhatsApp MCP Server for controlling Claude Code, Cursor, Windsurf, VS Code Copilot, Cline, Gemini, and ChatGPT from your phone" width="100%" />

# WhatsLoom: WhatsApp MCP Server for Claude Code, Cursor & AI Coding Agents

**Code from your phone over WhatsApp. Text or send a voice note and your local AI coding agents edit files, navigate LSP symbols, run tests, and reply in voice, 100% free.**

Built on **Meta's official WhatsApp Agent Platform API (`/agent/v1`)** with zero account ban risk and no QR code re-scanning. Connects to **any MCP client** (Claude Code, Cursor, Windsurf, VS Code Copilot, Cline, Roo Code, Zed, Claude Desktop, Gemini CLI, Gemini Web, OpenAI Codex, and ChatGPT) over `stdio` or Streamable HTTP.

[![CI](https://github.com/abuzarintelligence/whatsloom/actions/workflows/ci.yml/badge.svg)](https://github.com/abuzarintelligence/whatsloom/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.17-339933.svg)](./package.json)
[![API: Official Meta Agent v1](https://img.shields.io/badge/WhatsApp%20API-Official%20%2Fagent%2Fv1-25D366.svg)](#why-whatsloom-vs-other-whatsapp-mcp-servers)

[5-Minute Quick Start](#5-minute-quick-start) · [Live Demos](#see-it-in-action) · [Why WhatsLoom](#why-whatsloom-vs-other-whatsapp-mcp-servers) · [Multi-Agent Crew Mode](#multi-agent-crew-mode--automatic-file-locking) · [Free Voice Notes](#free-two-way-voice-notes) · [All MCP Clients](#supported-mcp-clients) · [FAQ](#frequently-asked-questions)

</div>

---

## See It in Action

Send a single message or voice note in WhatsApp to dispatch parallel tasks across your connected AI coding tools (`@cursor`, `@windsurf`, `@claude`, `@gemini`, `@chatgpt`), stream live test output, and get a spoken voice summary when the job finishes.

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Control Cursor, Windsurf, Claude &amp; Gemini from One Chat</strong><br />
      <sub><a href="./assets/demo-cursor-multi-tool.mp4">Watch HD MP4 Demo</a></sub><br /><br />
      <img src="./assets/demo-cursor-multi-tool.gif" alt="Animated WhatsApp demo showing @cursor, @windsurf, @claude, and @gemini preparing a pull request in parallel and sending a voice wrap-up" width="340" />
    </td>
    <td align="center" width="50%">
      <strong>Multi-Model Release Workflow (<code>@claude @gemini @chatgpt</code>)</strong><br />
      <sub>Parallel backend, UI, and E2E test execution from your phone</sub><br /><br />
      <img src="./assets/demo-multi-agent-workflow.gif" alt="Animated WhatsApp demo showing @claude, @gemini, and @chatgpt running backend fixes, docs, and tests in parallel from WhatsApp" width="340" />
    </td>
  </tr>
</table>

---

## 5-Minute Quick Start

### Prerequisites

- **Node.js >= 18.17** (`node -v`)
- **Free WhatsApp Agent API key** created directly inside the WhatsApp app (`Settings -> Agents -> Create an agent -> Chat info -> API key`). No Meta Business verification or webhooks required.
- *(Optional)* Free **ngrok authtoken** for remote web clients (Gemini Web, ChatGPT, Claude.ai) or multi-agent HTTP mode.
- *(Optional)* Local Python environment for 100% free voice notes, and Playwright + Chromium for batch UI testing (`ui_test_run`).

### Step 1: Clone and Install

```bash
git clone https://github.com/abuzarintelligence/whatsloom.git
cd whatsloom
npm install
```

### Step 2: Add Your WhatsApp Agent API Key and Verify

```bash
cp .env.example .env
```

Open `.env` and set your key:

```env
WHATSAPP_AGENT_TOKEN=your_whatsapp_agent_api_key_here

# Optional: for remote Streamable HTTP + ngrok mode (multi-agent hub, Gemini Web, ChatGPT, Claude.ai)
NGROK_AUTHTOKEN=your_ngrok_authtoken_here
NGROK_DOMAIN=your-optional-static-domain.ngrok-free.app
```

Run the built-in health check, then open your agent's chat in WhatsApp and **send one message** (for example, `hi`) so Meta automatically verifies you as the creator:

```bash
npm run doctor
```

### Step 3: Connect Your AI Coding Client

#### Claude Code (CLI)

```bash
claude mcp add --scope user whatsloom -- node /absolute/path/to/whatsloom/bin/cli.js
```

#### Cursor (`.cursor/mcp.json` or `~/.cursor/mcp.json`)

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

#### Multi-Agent Hub, Gemini Web, ChatGPT, or Claude.ai (Streamable HTTP + ngrok)

```bash
npm run dev
```

Copy the printed private endpoint (`https://<your-tunnel>.ngrok-free.app/mcp/<your-secret-token>`) into **Cursor / Windsurf (URL mode)**, **Gemini Web**, **Claude.ai Custom Connectors**, or **ChatGPT MCP Connectors**.

<details>
<summary><strong>More Client Configs: Windsurf, VS Code Copilot, Cline / Roo Code, Zed, Claude Desktop, Gemini CLI, Codex CLI &amp; Docker</strong></summary>

#### Windsurf (`~/.codeium/windsurf/mcp_config.json`)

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

#### VS Code - GitHub Copilot MCP (`.vscode/mcp.json`)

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

#### Cline / Roo Code (`cline_mcp_settings.json`)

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

#### Zed (`settings.json`)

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

#### Claude Desktop (`claude_desktop_config.json`) &amp; Gemini CLI (`~/.gemini/settings.json`)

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

#### OpenAI Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.whatsloom]
command = "node"
args = ["/absolute/path/to/whatsloom/bin/cli.js"]
```

#### Self-Hosted Docker (`docker compose`)

```bash
cp .env.example .env
HOST_WORKSPACE_DIR=/path/to/your/projects docker compose up -d
```

The Streamable HTTP endpoint runs at `http://localhost:8765/mcp/<your-secret-token>`.

</details>

### Step 4: Start the Zero-Token Watchdog Loop

Paste this standby prompt into your AI coding agent (or trigger the built-in MCP prompt `whatsapp_session`, or run `/prompt` inside `npm run dev` to copy it):

```text
Call `playbook`, read it completely, then start the WhatsApp watchdog loop.
```

Your agent messages you on WhatsApp: `ready in <workspace>. What should I do?` and waits cleanly for up to 12 hours without burning idle LLM tokens.

---

## Why WhatsLoom vs. Other WhatsApp MCP Servers?

Most WhatsApp MCP servers read personal chat history through unofficial WhatsApp Web bridges (Baileys / whatsmeow) that risk account bans and expire QR sessions. WhatsLoom is purpose-built to **remote-control local coding workspaces, terminals, LSP symbol engines, UI tests, and multi-agent coding crews safely** from your phone.

| Feature | WhatsLoom | Unofficial WA Web MCPs | WhatsApp Business Cloud API MCPs | Mobile SSH / Termux |
| :--- | :---: | :---: | :---: | :---: |
| **Underlying API** | **Official Meta Agent Platform (`/agent/v1`)** | Unofficial WA Web bridge | Meta Business Cloud API | SSH / VPN |
| **Account Ban Risk** | **None** (official API) | **High** (violates WA ToS) | None | None |
| **QR Re-Scan Every ~20 Days** | **Never** | Required periodically | Never | N/A |
| **Setup &amp; Hosting** | **Local Node.js >= 18.17 (long-polling, no webhooks)** | Go + Python / CGO or Node bridge | Business verification + fees | VPN + keys + tmux |
| **MCP Clients Supported** | **Any MCP client (`stdio` + Streamable HTTP)** | Mostly local `stdio` | Remote HTTP | N/A |
| **Multi-Agent + Crew Mode** | **Built-in `@mentions`, `/use team`, file locking** | Single client | Single client | Manual panes |
| **LSP Symbols &amp; UI Testing** | **Built-in LSP bridge + `ui_test_run`** | None | None | Manual CLI |
| **Shared Skills &amp; Plugin Catalog** | **On-demand `data/*.json` + GitHub import** | None | None | None |
| **Two-Way Voice Notes** | **100% free local Whisper + Edge TTS** | External setup | Text / templates | None |
| **Idle Watchdog Loop** | **Up to 12h+ zero-token blocking wait** | None | None | Drops on network switch |

---

## Supported MCP Clients

Because WhatsLoom implements standard **Model Context Protocol (MCP)** over both `stdio` and Streamable HTTP, any MCP-compatible client works out of the box:

| Category | Compatible Tools &amp; Clients | Transport |
| :--- | :--- | :--- |
| **AI Code Editors &amp; IDEs** | **Cursor**, **Windsurf**, **VS Code (GitHub Copilot MCP)**, **Zed**, **JetBrains AI / MCP** | Local `stdio` or Streamable HTTP |
| **IDE Coding Extensions** | **Cline**, **Roo Code**, **Continue**, **Kilo Code** | Local `stdio` or Streamable HTTP |
| **Terminal Coding CLIs** | **Claude Code**, **Gemini CLI**, **OpenAI Codex CLI**, **OpenCode**, **Aider (MCP)** | Local `stdio` |
| **Desktop &amp; Web AI Apps** | **Gemini Web (`gemini.google.com`)**, **Claude Desktop**, **Claude.ai (Custom Connectors)**, **ChatGPT (MCP Connectors)** | `stdio` or Streamable HTTP + `ngrok` |

---

## Authentic WhatsApp Experience &amp; Local-Coding Case Study

Every interaction stays inside your native WhatsApp chat with prefixed agent replies (`[cursor] :`, `[claude] :`, `[gemini] :`), voice note waveforms, slash commands, and native PDF/document cards.

<table>
  <tr>
    <td align="center" width="50%">
      <strong>1. Cursor, Windsurf &amp; Cline in WhatsApp</strong><br />
      <sub>Refactor hooks, update Tailwind tokens, run Jest, and reply by voice</sub><br /><br />
      <img src="./assets/whatsapp-cursor-coding-tools.png" alt="WhatsApp Dark Mode screenshot showing user messaging @cursor, @windsurf, and @cline to refactor code and run Jest tests" width="82%" />
    </td>
    <td align="center" width="50%">
      <strong>2. Multi-Model Chat (<code>@claude @gemini @chatgpt</code>)</strong><br />
      <sub>Parallel updates from multiple AI models in one WhatsApp thread</sub><br /><br />
      <img src="./assets/whatsapp-multi-agent.png" alt="WhatsApp Dark Mode screenshot showing parallel status updates from @claude, @gemini, and @chatgpt" width="82%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>3. Two-Way Voice Notes (100% Free)</strong><br />
      <sub>Speak instructions on the go; receive text progress &amp; spoken replies</sub><br /><br />
      <img src="./assets/whatsapp-voice-notes.png" alt="WhatsApp Dark Mode screenshot showing a 0:14 incoming voice message and a 0:09 spoken voice note reply" width="82%" />
    </td>
    <td align="center" width="50%">
      <strong>4. Slash Commands &amp; Instant File Transfer</strong><br />
      <sub><code>/agents</code>, <code>/get</code> PDF delivery, and live <code>/status</code></sub><br /><br />
      <img src="./assets/whatsapp-files-commands.png" alt="WhatsApp Dark Mode screenshot showing /agents list, /get PDF delivery, and live /status" width="82%" />
    </td>
  </tr>
</table>

### Case Study: Code Locally Directly from the Gemini Web App

You do not even need a local IDE open to ship code. Connecting WhatsLoom over Streamable HTTP (`ngrok`) to **Gemini Web (`gemini.google.com`)** gives Gemini full access to your local repositories, file editors, LSP symbols, UI test runner, and terminal while streaming test results to WhatsApp.

<div align="center">
  <img src="./assets/gemini-web-coding-case-study.jpg" alt="Gemini web app connected to WhatsLoom patching a Stripe webhook handler, running 42/42 Jest tests locally, and sending the summary to WhatsApp" width="100%" />
</div>

---

## Multi-Agent Crew Mode &amp; Automatic File Locking

Run **multiple AI coding agents side-by-side in one WhatsApp chat**. Each agent gets its own `/mcp/<token>` endpoint, private inbox, active workspace pointer, and process table.

- **Direct `@mentions`:** Route tasks without switching your active agent (`@cursor fix strict TS errors`, `@claude review the API`, `@all give me a 2-line status`).
- **Persistent Crew Mode (`/use team` or `@team <goal>`):** All connected agents receive the shared goal, coordinate via `team_message`, lock in a shared plan (`team_plan_set`) and hierarchy (`team_hierarchy_set`), claim todos (`team_todo_claim`), and persist decisions in `data/crew_state.json` across restarts.
- **Automatic Internal File Locking:** Overlapping writes across parallel agents are caught automatically at the server layer. Waiting agents get a clear natural-language notice, and the lock holder receives a `[FILE LOCK REQUEST]` to coordinate handoff via `team_message`.
- **Shared On-Demand Skills, MCP &amp; Plugin Catalog:** Store reusable `SKILL.md` workflows, MCP configs, and Claude-compatible GitHub plugins (`.claude-plugin/plugin.json`, `skills/*/SKILL.md`, `commands/*.md`, `.mcp.json`) in `data/*.json`. Agents browse compact metadata (`catalog_list`) and expand full instructions only when needed (`catalog_expand`), keeping idle token usage lean.

---

## Free Two-Way Voice Notes

Hold the mic in WhatsApp and talk instead of typing code prompts on a phone screen. **100% free with zero paid voice APIs or subscriptions.**

- **Incoming voice notes:** Automatically transcribed locally on your machine using Faster-Whisper in parallel chunks (supports English, Urdu, and dozens of languages) and delivered straight to your coding agent.
- **Outgoing voice replies:** Agents send clean text for diffs and logs, and reply with natural Microsoft Edge TTS voice notes (`whatsapp_send_voice` or inline `[voice]...[/voice]` tags) when you ask for a spoken update. Configure any voice via `WA_TTS_VOICE` in `.env` (for example, `en-US-GuyNeural`, `en-GB-RyanNeural`, `ur-PK-AsadNeural`).

---

## Architecture

```mermaid
flowchart LR
    U["You on WhatsApp\n(Text, Voice Notes, Images, /commands)"] <-->|"Long-Poll /agent/v1\n(No Webhook Needed)"| WA["Meta WhatsApp Agent\nPlatform API"]
    WA <-->|"GET /updates · POST /messages"| CORE["WhatsLoom MCP Server\n(Node.js ES Modules)"]

    subgraph LocalWorker ["Built-In Voice (100% Free)"]
        FW["Faster-Whisper\n(Local Transcription)"]
        TTS["Edge TTS\n(Spoken Replies)"]
    end

    CORE <--> LocalWorker

    subgraph Transports ["Any MCP Client (stdio & Streamable HTTP + ngrok)"]
        A1["Cursor / Windsurf / Cline\n/mcp/<token-1>"]
        A2["Claude Code / Desktop\n/mcp/<token-2>"]
        A3["Gemini / ChatGPT / Codex\n/mcp/<token-3>"]
    end

    CORE <-->|"@cursor · /use team"| A1
    CORE <-->|"@claude · /use team"| A2
    CORE <-->|"@gemini · @chatgpt"| A3

    CORE <--> STATE["Local Per-User State (gitignored)\ndata/crew_state.json · skills.json · mcps.json · plugins.json"]
    A1 & A2 & A3 <--> WS["Local Workspaces (Any Drive)\nFiles · Internal File Locks · LSP · UI Tests · Terminal"]
```

---

## Reference Documentation

<details>
<summary><strong>WhatsApp Slash Commands &amp; Multi-Agent Terminal REPL</strong></summary>

Slash commands execute **instantly at the server layer**, even while an agent is compiling or running tests:

| Command | Description |
| :--- | :--- |
| `/help` | Shows all available WhatsApp slash commands and `@mention` syntax. |
| `/status` | Reports active workspace, remaining job time, running processes, and queued messages. |
| `/agents` | Lists all registered agents and marks the active agent. |
| `/use <name \| number \| team>` | Switches the active agent or enables Crew/Team mode (`team`). |
| `/team on \| off \| status \| reset` | Toggles Crew mode, inspects active plan/todos, or clears persisted crew state. |
| `@team <msg>` | Dispatches a shared task to all connected agents in Crew mode. |
| `@<agent> <msg>` | Routes a message to one or more specific agents (`@cursor @claude ...`). |
| `@all <msg>` | Broadcasts a message to every connected agent simultaneously. |
| `/get <file \| folder \| glob>` | Sends a file, glob match (`docs/**/*.pdf`), or auto-zipped folder directly to WhatsApp. |
| `/ws list` / `/ws find <q>` / `/ws use <n>` / `/ws info` | Lists recent repos, scans all drives for projects, switches workspaces, or shows git branch info. |
| `/job <hours>` / `/stop` | Extends the keep-alive session timer (e.g., `/job 12`) or gracefully ends the loop. |

**Terminal REPL commands while running `npm run dev`:** `/new <name>`, `/prompt [name]`, `/url [name]`, `/list`, `/use <name>`, `/use team`, `/rm <name>`.

</details>

<details>
<summary><strong>Complete MCP Tool Reference (LSP, UI Testing, Crew Mode, Catalog, Media &amp; Messaging)</strong></summary>

WhatsLoom also exposes dynamic **LSP semantic code tools** when the language server bridge is active, **1 MCP resource** (`playbook://index`), and **1 MCP prompt** (`whatsapp_session`):

| Category | Tools | Purpose |
| :--- | :--- | :--- |
| **Playbooks &amp; Session** | `playbook`, `playbook_expand`, `server_status`, `job_extend` | Load core rules (`PLAYBOOK.md`), expand specialized playbooks (`team_mode`, `skills_plugins`, `mutex_protocol`) on demand, check health, extend session hours. |
| **Workspace Discovery** | `workspace_list_drives`, `workspace_find`, `workspace_select`, `workspace_info` | Scan local drives for repos (`git`, `package.json`, `Cargo.toml`, `go.mod`) and switch projects dynamically. |
| **File Operations &amp; Media** | `read_file`, `write_file`, `write_binary_file`, `read_binary_file`, `upload_files`, `view_image`, `edit_file`, `change_lines`, `delete_file`, `move_file`, `list_directory` | Anti-bloat progressive reading, atomic CRLF-aware edits, CPU/RAM-throttled parallel binary uploads, MCP image inspection, and automatic cross-agent file locking. |
| **Code Search &amp; LSP** | `search_files`, `grep_search`, `find_definition` + dynamic LSP symbol tools | Paginated glob/regex search plus semantic symbol lookup, references, diagnostics, and safe renames. |
| **Batch UI Testing** | `ui_test_run` | Run multi-step selector-chain Playwright tests in one headless browser session with timings, console/HTTP error capture, and automatic failure screenshots. |
| **Terminal &amp; Processes** | `execute_command`, `command_output`, `command_input`, `command_kill`, `command_list` | Run builds/tests with live WhatsApp tail streaming (`notify: true`), manage background dev servers, and answer stdin prompts. |
| **Crew / Team Mode** | `team_status`, `team_message`, `team_hierarchy_set`, `team_plan_set`, `team_todo_claim`, `team_todo_update`, `team_memory_add`, `team_complete` | Persistent multi-agent planning, role hierarchy, todo claiming, shared memory, and teardown across restarts. |
| **Shared Catalog** | `catalog_list`, `catalog_expand`, `catalog_attach`, `catalog_import_github`, `catalog_remove` | Shared locked `data/*.json` registry for skills, MCP entries, and Claude-compatible GitHub plugins. |
| **WhatsApp Messaging** | `whatsapp_send`, `whatsapp_send_voice`, `whatsapp_progress`, `whatsapp_send_file`, `whatsapp_typing`, `whatsapp_check_messages`, `whatsapp_wait_for_message`, `whatsapp_status` | Send text, voice, and files (up to 16 MB, auto-zipping folders), throttle progress updates to Meta's 12 msg/min cap, and run the zero-token blocking watchdog loop. |

</details>

<details>
<summary><strong>Environment Variables &amp; Troubleshooting</strong></summary>

All settings live in `.env` (see [`.env.example`](./.env.example)):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `WHATSAPP_AGENT_TOKEN` | *(required)* | API key from WhatsApp -> Settings -> Agents -> Create agent -> Chat info -> API key. |
| `WHATSAPP_ALLOWED_USERS` | *(creator only)* | Optional comma-separated extra sender IDs allowed to message the agent. |
| `WHATSAPP_ANNOUNCE_START` | `true` | Sends an online announcement on startup once creator is verified. |
| `WHATSAPP_PROGRESS_MIN_INTERVAL` | `15` | Minimum seconds between `whatsapp_progress` updates (respects Meta's 12 msg/min cap). |
| `WHATSAPP_MEDIA_ENABLED` | `true` | Automatically downloads incoming WhatsApp images/documents into `<workspace>/.whatsapp-inbox/`. |
| `NGROK_AUTHTOKEN` / `NGROK_DOMAIN` | *(optional)* | ngrok v3 authtoken and optional reserved static domain for stable multi-agent URLs. |
| `MCP_HTTP_PORT` / `MCP_HTTP_HOST` | `8765` / `127.0.0.1` | Local bind address for Streamable HTTP transport. |
| `MCP_AUTH_TOKEN` | *(auto-generated)* | Secret bearer/path token protecting `/mcp/<token>`. |
| `WORKSPACE_DIR` / `FS_SCOPE` | *(none)* / `workspace` | Optional startup workspace path and file-access sandbox (`workspace` or `any`). |
| `COMMAND_TIMEOUT_SECONDS` | `600` | Seconds before a foreground command automatically transitions to background mode. |
| `JOB_DEFAULT_HOURS` / `WAIT_DEFAULT_SECONDS` | `12` / `3600` | Keep-alive watchdog session duration and blocking wait window (max `43200`). |
| `WATCHDOG_IDLE_MINUTES` | `5` | Warns you on WhatsApp if your message sits unread because an agent exited or stalled. |
| `WHISPER_ENABLED` / `WHISPER_MODEL` / `WHISPER_DEVICE` | `true` / `base` / `cpu` | Local Faster-Whisper transcription settings (`tiny`, `base`, `small`, `medium`, `large-v3`). |
| `WA_TTS_VOICE` | `en-US-GuyNeural` | Built-in Edge TTS voice personality for spoken replies. |

**Common Fixes (run `npm run doctor` first):**

| Symptom / Error | Cause | Fix |
| :--- | :--- | :--- |
| `auth error` in `whatsapp_status` | Expired or revoked WhatsApp Agent API key | Regenerate the key in WhatsApp -> Settings -> Agents -> Chat info -> API key, update `.env`, and restart. |
| `recipient unknown` or `queued` | Creator has not messaged the agent chat yet | Send any message (e.g. `hi`) to your agent chat on WhatsApp once. |
| `poll conflict` | Two processes are polling the same `WHATSAPP_AGENT_TOKEN` | Stop the other running `whatsloom` instance. |
| MCP client times out during wait | Client enforces a short tool-call timeout | Lower `WAIT_MIN_SECONDS` and `WAIT_DEFAULT_SECONDS` in `.env` (e.g., `120`). |
| Voice notes not working | Python voice environment not found | Set `WHISPER_CONDA_ENV` or `WHISPER_PYTHON` in `.env`, or set `WHISPER_ENABLED=false`. |
| File locked by another agent | Two agents tried editing the same file simultaneously | Check `[FILE LOCK REQUEST]` and coordinate handoff via `team_message`. |

</details>

---

## Security &amp; Privacy Model

- **Creator-only access control:** Only the verified WhatsApp creator (and explicitly listed `WHATSAPP_ALLOWED_USERS`) can send commands. Unrecognized senders are ignored.
- **Zero-trust secret refusal:** `whatsapp_send_file` and `/get` strictly block `.env`, `.env.*`, `id_rsa`, `id_ed25519`, `*.pem`, `*.pfx`, `secrets.json`, `.npmrc`, `.netrc`, and `.git-credentials`.
- **Workspace sandboxing &amp; command denylist:** File operations stay confined to the active workspace (`FS_SCOPE=workspace`) and destructive shell patterns (`rm -rf /`, `format`, `mkfs`, fork bombs) are blocked at the server layer.
- **Per-user state gitignored:** `.env`, `data/*.json` (crew plans, shared memory, catalogs), LSP caches, and screenshots stay local and untracked.
- **Encryption notice:** Per Meta's WhatsApp Agent Platform design, chats with WhatsApp Agents are **not end-to-end encrypted**. Never paste passwords, API keys, or `.env` secrets into WhatsApp.

---

## Frequently Asked Questions

### How do I control Claude Code or Cursor from my phone?
Connect WhatsLoom as an MCP server in Claude Code (`claude mcp add`) or Cursor (`.cursor/mcp.json`), add your free Meta WhatsApp Agent API key in `.env`, and run the standby watchdog prompt. You can then text or send voice notes in WhatsApp to edit files, run builds, and review test output from anywhere.

### Will WhatsLoom get my WhatsApp number banned?
No. Unlike unofficial Baileys or whatsmeow bridges that reverse-engineer WhatsApp Web, WhatsLoom uses **Meta's official WhatsApp Agent Platform API (`/agent/v1`)** with an API key created directly in WhatsApp Settings.

### How does WhatsLoom work without webhooks or a public server?
It uses long-polling (`GET /agent/v1/updates`) against Meta's API, so local `stdio` setups need zero open ports or webhooks. The optional local `ngrok` tunnel is only needed for remote cloud clients (Gemini Web, ChatGPT, Claude.ai) or multi-agent HTTP endpoints.

### Can I run Cursor, Windsurf, Claude Code, and Gemini together in one chat?
Yes. Start `npm run dev`, create named endpoints with `/new cursor`, `/new claude`, `/new gemini` (or any custom names), and attach each client to its own URL. Address specific tools with `@cursor` or `@claude`, or coordinate everyone together with `/use team`.

### Does the 12-hour watchdog loop burn LLM tokens while idle?
No. `whatsapp_wait_for_message` blocks inside a single MCP tool call (up to 12 hours) with lightweight 10-second MCP heartbeats. The LLM only wakes up and spends tokens when you send a message.

### Are voice notes and voice replies really 100% free?
Yes. Incoming voice notes are transcribed locally with Faster-Whisper and outgoing spoken replies use Microsoft Edge TTS, requiring no paid voice API keys or subscriptions.

---

## Contributing &amp; License

Contributions, issues, and pull requests are welcome.

- [`CONTRIBUTING.md`](./CONTRIBUTING.md) for local setup and PR guidelines
- [`ROADMAP.md`](./ROADMAP.md) for planned milestones
- [`PLAYBOOK.md`](./PLAYBOOK.md) for the agent operating contract
- [`CHANGELOG.md`](./CHANGELOG.md) for release history
- [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)

Licensed under the **MIT License** ([`LICENSE`](./LICENSE)).

> If WhatsLoom helps you ship code from your phone, consider starring the repo so other developers can find it.
