#!/usr/bin/env node
/**
 * Local Stdio MCP Server for coding agents (agy, Claude Code, Codex).
 *
 * Registered automatically by `npm run apply` in every agent that is installed.
 * NEVER spawns a second blank Chrome window — instead ensures the lightweight local
 * relay (127.0.0.1:8787) is running so the user's EXISTING logged-in Chrome extension
 * (`extension/`) or existing remote-debugging session handles Gemini Chat directly.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { BRIDGE_ROOT, LOGS_DIR, loadConfig } from "./config.mjs";
import { askGeminiWeb, getGeminiResearch, newSessionKey } from "./ask-gemini.mjs";
import { geminiOptions } from "./gemini-options.mjs";
import { openInExistingBrowser } from "./chrome-autoconnect.mjs";
import { getUnifiedStatus } from "./status.mjs";

function shouldAutoOpenNow(cooldownMs = 30000) {
  if (process.env.BRIDGE_NO_AUTO_OPEN === "1") return false;
  const stampFile = path.join(LOGS_DIR, "last-auto-open.txt");
  try {
    const prev = Number(fs.readFileSync(stampFile, "utf8").trim() || "0");
    if (Date.now() - prev < cooldownMs) return false;
  } catch {}
  try {
    fs.writeFileSync(stampFile, String(Date.now()), "utf8");
  } catch {}
  return true;
}

async function waitForRelayHealth(base, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(800) });
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

async function ensureLocalRelayAndAutoOpen() {
  const cfg = loadConfig();
  const base = `http://${cfg.host}:${cfg.port}`;
  let health = await waitForRelayHealth(base, 700);

  if (!health) {
    try {
      const logFd = fs.openSync(path.join(LOGS_DIR, "server-bg.log"), "a");
      const child = spawn(process.execPath, [path.join(BRIDGE_ROOT, "src", "server.mjs")], {
        cwd: BRIDGE_ROOT,
        detached: true,
        windowsHide: true,
        stdio: ["ignore", logFd, logFd],
      });
      child.unref();
    } catch {}
    health = await waitForRelayHealth(base, 3000);
  }

  if (health?.chromeNativeConnected) {
    // Already connected directly to existing ordinary Chrome via DevToolsActivePort
    return;
  }

  if (health?.chromeAutoConnectAvailable) {
    // Trigger Chrome's native 1-click "Allow remote debugging" prompt on existing Chrome (no extension!).
    if (health.chromeNativeConnecting) return;
    const tryConnect = () =>
      fetch(`${base}/chrome/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeoutMs: 60000 }),
        signal: AbortSignal.timeout(65000),
      }).then((r) => r.json()).catch(() => null);

    const attempt = tryConnect();
    const quick = await Promise.race([attempt, new Promise((r) => setTimeout(() => r("pending"), 2000))]);
    if (quick === "pending" || quick?.ok) return;

    // Chrome had no visible window (background tray only -> 403 Connection rejected) or wasn't open yet.
    // Open normal logged-in Chrome to Gemini first, then retry native connect so the Allow dialog can appear.
    if (shouldAutoOpenNow(30000)) {
      openInExistingBrowser("https://gemini.google.com/app");
      await new Promise((r) => setTimeout(r, 2500));
      tryConnect();
    }
    return;
  }

  if (health?.chromeExtensionConnected) {
    // Ask existing Chrome extension to activate/open the Gemini tab without duplicates
    if (!shouldAutoOpenNow(30000)) return;
    try {
      const r = await fetch(`${base}/ext/open-gemini`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) return;
    } catch {}
    openInExistingBrowser("https://gemini.google.com/app");
  }
  // Never auto-open the /setup instruction page in the user's Chrome.
}

// Default ON via MCP tools: lazily ensure local relay & Chrome connection on first tool call
// (never opens unwanted /setup tabs on agy startup).

// Each agent session starts its own copy of this process, so one key here = one Gemini chat per session:
// tasks in different sessions run in separate chats at the same time, follow-ups keep their chat's context.
let sessionKey = newSessionKey();

const server = new McpServer({
  name: "gemini-planner",
  version: "1.3.0",
});

server.registerTool(
  "ask_gemini_planner",
  {
    title: "Ask Gemini Web Chat (Existing Chrome Planner)",
    description:
      "Bridge on Gemini: packs local workspace code context (no extra file-read turns for you) and asks Gemini in the user's EXISTING logged-in Chrome (gemini.google.com/app, their Google AI subscription) an architecture, exploration, code-review, or bug-diagnosis question. Use it when the user runs /bridge or asks for Gemini's view; skip for 1-2 line edits, >3-turn live debugging, already-read files, local media/browser tools, sensitive secrets, or >10-file repetitive edits. When the user names one of Gemini's own models or tools (Deep Research, Canvas, image ...), pass model / tool / deep_research.",
    inputSchema: {
      question: z.string().min(3).describe("The design, code-review, or bug-diagnosis question for Gemini Planner."),
      workspace: z.string().optional().describe("Absolute path to the project folder to pack automatically."),
      files: z.array(z.string()).optional().describe("Optional specific file paths (relative to workspace or absolute) to focus on."),
      new_chat: z.boolean().optional().describe("true = move this session to a brand-new Gemini chat (for an unrelated task). Default: keep this session's Gemini chat, so follow-ups keep their context (Deep Research always starts its own chat)."),
      model: z.string().optional().describe("Gemini's own model for this one question, by (part of) the name shown in Gemini's model picker, e.g. \"Neon\", \"카본\", \"Hydrogen\", \"자동\". An unknown name fails with the list of models the picker offers now. The picker is put back afterwards. Chrome route only. Use only when the user names a model."),
      tool: z.string().optional().describe("Gemini's own tool for this one question, by (part of) the name shown in Gemini's tools menu, e.g. \"Deep Research\", \"Canvas\", \"Google 검색\", \"이미지\", \"동영상\", \"음악\", \"가이드 학습\". An unknown name fails with the list of tools the menu offers now. The question is sent alone (no code context). Image / video / music answers come back as the Gemini chat link. Chrome route only. Use only when the user names a tool. \"Deep Research\" here is the same as deep_research: true."),
      thinking_level: z.string().trim().min(1).optional().describe("Explicit model required. low, medium or high (낮음/중간/높음). 'Neon High' as model is equivalent. Never downgrade an unavailable setting."),
      deep_research: z.boolean().optional().describe("Use only on explicit request. Starts Gemini Deep Research with sources using the user's quota. No project files sent. Returns a job ID by default."),
      background: z.boolean().optional().describe("Deep Research only. Default true: retrieve with get_gemini_research(job_id). False waits inline for long-timeout clients."),
    },
  },
  async ({ question, workspace, files, new_chat, deep_research, model, tool, thinking_level, background }, { signal }) => {
    try {
      const options = geminiOptions({ deepResearch: deep_research, model, tool, thinkingLevel: thinking_level, background });
      if (background == null) options.background = options.deepResearch;
      await ensureLocalRelayAndAutoOpen();
      if (new_chat === true) sessionKey = newSessionKey();
      const res = await askGeminiWeb({
        question,
        workspace: workspace || null,
        files: files || [],
        newChat: new_chat !== false, // only for the fallback routes that have no tab per session
        ...options,
        session: sessionKey,
        signal, // cancelled in the agent -> Gemini is stopped too
      });
      return {
        content: [
          {
            type: "text",
            text: res.job ? res.response : `${res.response}\n\n---\n[gemini-planner (${res.via}): packed ${res.contextChars} chars, replied in ${(res.elapsedMs / 1000).toFixed(1)}s]`,
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `ask_gemini_planner failed: ${err.message}\n\n` +
              (model || tool || thinking_level || deep_research || background
                ? "Tell the user what failed. Do not resubmit, switch models or simulate research."
                : "[AUTO-FALLBACK] Do not retry in a loop. Continue with local tools."),
          },
        ],
      };
    }
  }
);

server.registerTool(
  "check_gemini_options",
  {
    title: "Check Gemini model, thinking level and Deep Research",
    description: "Check the picker in a temporary Gemini tab without submitting a question. Read the available models, verify requested settings, then restore the original selection.",
    inputSchema: {
      model: z.string().trim().min(1).optional(),
      thinking_level: z.string().trim().min(1).optional(),
      deep_research: z.boolean().optional(),
    },
  },
  async ({ model, thinking_level, deep_research }) => {
    try {
      const options = geminiOptions({ model, thinkingLevel: thinking_level, deepResearch: deep_research, checkOnly: true });
      await ensureLocalRelayAndAutoOpen();
      const result = await askGeminiWeb(options);
      return { isError: result.modelRestored === false, content: [{ type: "text", text: result.response }] };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: err.message }] };
    }
  }
);

server.registerTool(
  "get_gemini_research",
  {
    title: "Check Deep Research progress or fetch the finished report",
    description: "Look up an existing research job on the same relay. Does not send another prompt. If pending, keep the ID and wait before checking again.",
    inputSchema: {
      job_id: z.string().uuid(),
      wait_seconds: z.number().int().min(0).max(20).optional().describe("Wait up to 20 seconds for completion. Default 0."),
    },
    annotations: { readOnlyHint: true },
  },
  async ({ job_id, wait_seconds }) => {
    try {
      const result = await getGeminiResearch(job_id, wait_seconds);
      return { isError: !!result.failed, content: [{ type: "text", text: result.response }] };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: err.message }] };
    }
  }
);

server.registerTool(
  "cancel_gemini_research",
  {
    title: "Stop a running Deep Research job",
    description: "Stop a Deep Research job by its job ID: presses Gemini's own stop button, then checks on the reloaded chat that the research is off (about 10 seconds). Use only when the user asks to stop it; a stopped job returns no report.",
    inputSchema: { job_id: z.string().uuid() },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  },
  async ({ job_id }) => {
    try {
      const { job, failed, response } = await getGeminiResearch(job_id, 0, { cancel: true });
      return { isError: !!failed, content: [{ type: "text", text: (job.stage === "completed" ? "이미 끝난 조사라 중단하지 않았습니다.\n\n" : "") + response }] };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: err.message }] };
    }
  }
);

server.registerTool(
  "bridge_status",
  {
    title: "Check Bridge on Gemini Status",
    description:
      "Verifies MCP registration, /bridge skill, existing Chrome connection, local relay health, and optional Cloudflare tunnel in one call.",
    inputSchema: {},
  },
  async () => {
    const status = await getUnifiedStatus();
    return {
      content: [{ type: "text", text: JSON.stringify(status, null, 2) }],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
