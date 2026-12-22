# AI Agent Auto-Install & Auto-Apply Guide (`AGENTS.md`)

When a user sends you this repository URL and asks you to **install and apply** `bridge-on-gemini` (formerly `gemini-agy-bridge`) on their PC, execute these exact steps cleanly. It works the same whether you are agy, Claude Code or Codex. **Do NOT look for `ego-browser` or external browser extensions — this repo uses standard system Chrome/Edge with zero extra dependencies.**

## Step 1: Clone, Install, and Apply the Global MCP + `/bridge` Skill
```bash
git clone https://github.com/xodn-sell/bridge-on-gemini.git
cd bridge-on-gemini
npm install
npm run apply
```
What `npm run apply` automatically configures, for each agent that is installed:
1. Registers the local Stdio MCP server **`gemini-planner`** (`src/agy-mcp.mjs`), merged without overwriting existing servers:
   - agy: `~/.gemini/config/mcp_config.json`
   - Claude Code: `claude mcp add -s user gemini-planner ...`
   - Codex: a `[mcp_servers.gemini-planner]` block in `~/.codex/config.toml` (`tool_timeout_sec = 300`)
   - Every new session gains **`ask_gemini_planner`** (packs local code context → asks Gemini in the user's EXISTING logged-in Chrome → returns Gemini's architecture/patch spec), **`check_gemini_options`**, **`get_gemini_research`** / **`cancel_gemini_research`** (progress, report and stop for a Deep Research job) and **`bridge_status`**.
2. Installs the global **`/bridge` skill**: agy `~/.gemini/config/skills/bridge` (default ON, 6 inefficient scenarios auto-OFF), Claude Code `~/.claude/skills/bridge` (runs only when the user types `/bridge`), Codex `~/.agents/skills/bridge` (`$bridge`). Does NOT overwrite the user's `~/.gemini/GEMINI.md`, `CLAUDE.md` or `AGENTS.md`.
3. Tell the user to open a new session of their agent so the new MCP server and skill load.

## Step 2: Verify Everything in One Command
```bash
npm run status
```
Confirm:
- `agyToGemini.mcpConfigRegistered === true`
- `agyToGemini.bridgeSkillInstalled === true`
- `agyToGemini.chromeBinary` is detected (Chrome or Edge)

## Step 3: Connect the User's EXISTING Chrome (Zero Extension Install, No Second Browser Window, No Re-Login!)
Tell the user cleanly (takes 5 seconds):
1. **(Recommended, Chrome 144+)** In your already-logged-in **existing Chrome**, open `chrome://inspect/#remote-debugging` in the address bar → check **"Use remote debugging"** once.
2. In a new agent session, call `/bridge ...` (`$bridge ...` in Codex). Chrome will show its official **"Allow remote debugging"** prompt at the top → click **Allow** to connect (maintained via keepalive). Because Chrome prompts on every new connection, one click is needed again whenever the connection drops (such as restarting Chrome or the bridge server); the bridge automatically re-triggers the prompt once on disconnect so the user can approve it ahead of time.
3. *(Fallback for Chrome 143 and earlier)* Open `chrome://extensions` → enable **Developer mode** → click **Load unpacked** → select this repository's **`extension/`** folder.
4. Once `npm run status` reports `stage: "READY"` (`chromeNativeConnected: true` or `existingChromeExtensionConnected: true`), setup is complete!
