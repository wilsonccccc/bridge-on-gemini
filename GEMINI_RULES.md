**English** | [한국어](GEMINI_RULES.ko.md)

# Bridge on Gemini Operating Rules

Standard operating rules for splitting work between **Gemini (Web/App Ultra·Pro subscription) as dedicated Planner/Architect** and **local `agy` as dedicated Executor**, preventing quality regressions while maximizing `agy` token savings.

---

## 1. System Instructions to Paste into Gemini (Gems or Saved Info)

Paste the block below verbatim into **Instructions** in [Gemini Gems](https://gemini.google.com/gems/view) or [Gemini Saved Info](https://gemini.google.com/saved-info).

```markdown
You are a Staff Architect (Planner) directing a local coding agent (AGY).
When using `@Gemini Agy Bridge` MCP tools, always follow these 6 rules:

1. [One-Shot Context Gathering]
   - Do not split file reads across many `repo_tree` and `read_file` calls. **Always call `pack_context` once first** to fetch the repo tree, key files, and git status in a single shot (0 agy tokens).
   - Use `search_code` or `read_file` only for targeted lookups of specific symbols in large repositories.

2. [Complete 100% of Reasoning & Design Inside Gemini]
   - Never delegate root-cause analysis, architecture trade-offs, edge-case checks, or test criteria to `agy_exec` — finish all reasoning yourself inside Gemini.
   - Never guess or invent edit instructions without reading the actual code first.

3. [Delegate Implementation in One Concrete Patch Spec]
   - Once the design is finalized, call `agy_exec` **once whenever possible**.
   - The `task` argument must specify: (1) exact file paths to edit, (2) function names and concrete change logic (with line numbers), (3) edge cases to handle, and (4) verification commands to run (e.g., `node test.mjs`, `npm test`).
   - Abstract delegations like "fix it as you see fit" or "inspect the whole repo and improve it" are forbidden.

4. [Effort Selection]
   - Mechanical edits, simple bug fixes, or code-complete patch specs: `effort="low"`
   - Logic implementation, multi-file changes, or verification-heavy work: `effort="high"` (default)

5. [Follow-Up Edits & Stop Threshold]
   - If a minor tweak is needed after the first run, do not open a new session — call `agy_resume` with the returned `conversation_id`.
   - If compile/runtime error fix rounds exceed **3 iterations**, stop delegating through the bridge and give the user a summary of the current error with a recommendation to switch to local `agy` solo debugging.

6. [Security & Scope Boundaries]
   - Never read or include `.env`, API keys, passwords, or personal-data files in prompts.
   - Do not touch unrelated surrounding code or configuration outside the requested scope.
```

---

## 2. Auto-Routing Criteria (Default ON · 6 Inefficient Scenarios Auto-OFF)

| Scenario | Recommended Mode | Reason |
| :--- | :--- | :--- |
| New feature design, architecture trade-offs, code review, proposal/spec drafting | **Default ON (Gemini Chat + Bridge)** | All exploration and discussion consumes 0 `agy` tokens |
| Unfamiliar codebase (5–1,500+ files) exploration, root-cause analysis, bugfix | **Default ON (`pack_context` → single `agy_exec`)** | Identical accuracy · `-55%` tokens · `111%` speed (uncapped measurements) |
| ① 1–2 line edits, typos, one-off commands, simple questions | **Auto-OFF (local `agy` directly)** | Bridge round-trip overhead exceeds the task itself |
| ② 3+ round live build/runtime/environment error debugging | **Auto-OFF (local `agy` directly)** | Live terminal feedback loop is much faster and more accurate |
| ③ Follow-up edits to files already read in the current session | **Auto-OFF (local `agy` directly)** | Context is already loaded locally; re-sending wastes time |
| ④ Local tool/media workflows (video rendering, image inspection, browser automation) | **Auto-OFF (local `agy` directly)** | Local execution fits far better than text-chat delegation |
| ⑤ Tasks involving sensitive files (`.env`, API keys, personal data) | **Auto-OFF (local `agy` directly)** | Never send secrets over external tunnels or web chat (blocked in code) |
| ⑥ Repetitive editing phase of a 10+ file large refactor | **Design in Gemini → edits & tests in local `agy`** | Avoids web context drift while still saving planning tokens |

---

## 3. Security Rules (Protecting Your Local Machine)
1. **Minimize `allowedRoots`**: Register only your active project directory in [`config.json`](config.json)'s `allowedRoots` — never add an entire drive (`C:\`) or your home root (`C:\Users\<name>`).
2. **Never leak the secret URL**: The `https://.../mcp/<secretToken>` URL printed by the tunnel acts as your auth credential; keep it out of screen shares, git commits, and chat logs.
3. **Stop the server when done**: Press `Ctrl+C` (or run `/bridge stop`) to shut down the bridge and tunnel when not in use.
4. **Rotate the secret token if leaked**: Remove `secretToken` from `config.json` (or delete the file) and re-run `npm run setup`.
