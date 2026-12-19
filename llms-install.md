# Installing WhatsLoom (AI Agent Quick Install Guide)

This guide is for AI coding assistants (Cline, Claude Code, Cursor, Windsurf, Roo Code) installing the **WhatsLoom** WhatsApp MCP server (`https://github.com/abuzarintelligence/whatsloom`).

## Prerequisites
- Node.js >= 18.17
- A free WhatsApp Agent Platform API key from WhatsApp (`Settings -> Agents -> Create an agent -> Chat info -> API key`)

## Step 1: Clone and Install
```bash
git clone https://github.com/abuzarintelligence/whatsloom.git
cd whatsloom
npm install
cp .env.example .env
```

## Step 2: Configure `.env`
Ask the user for their `WHATSAPP_AGENT_TOKEN` and write it to `.env`:
```env
WHATSAPP_AGENT_TOKEN=<user_whatsapp_agent_api_key>
```
Optional for remote Streamable HTTP / multi-agent hub (`npm run dev`):
```env
NGROK_AUTHTOKEN=<user_ngrok_authtoken>
NGROK_DOMAIN=<optional_static_ngrok_domain>
```

## Step 3: Verify Setup
```bash
npm run doctor
```
Instruct the user to send one message (for example, `hi`) to their WhatsApp agent chat so Meta verifies them as the creator.

## Step 4: Register the MCP Server
Use the absolute path to `bin/cli.js`:

- **Claude Code:**
  ```bash
  claude mcp add --scope user whatsloom -- node /absolute/path/to/whatsloom/bin/cli.js
  ```
- **Cursor / Windsurf / Cline / Claude Desktop / Gemini CLI:**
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
- **VS Code (GitHub Copilot MCP `.vscode/mcp.json`):**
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

## Step 5: Start Watchdog Session
Once connected, call `playbook`, read it completely, and call `whatsapp_wait_for_message` to begin listening.
