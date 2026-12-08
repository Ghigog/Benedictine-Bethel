import { describe, expect, it, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { childEnv, cliStatus, runCli } from "@/lib/server/cli";

// A stand-in for the claude CLI: answers auth status, and replies to -p in stream-json.
const FAKE = `#!/usr/bin/env node
const a = process.argv.slice(2);
if (a[0] === "--version") { console.log("9.9.9 (Claude Code)"); process.exit(0); }
if (a[0] === "auth") { console.log(JSON.stringify({ loggedIn: process.env.FAKE_SIGNED_OUT ? false : true, authMethod: "claude.ai", email: "me@example.com" })); process.exit(0); }
let input = ""; process.stdin.on("data", (d) => (input += d)); process.stdin.on("end", () => {
  const out = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
  if (process.env.FAKE_FAIL) { out({ type: "result", subtype: "success", is_error: true, result: "Claude AI usage limit reached|1765000000" }); return; }
  const leaked = Object.keys(process.env).filter((k) => k.startsWith("ANTHROPIC_"));
  const schema = a.includes("--json-schema");
  const text = schema ? JSON.stringify({ ok: true }) : "Hello " + input.trim() + " leaked=" + leaked.join(",") + " system=" + a[a.indexOf("--system-prompt") + 1];
  out({ type: "system", subtype: "init" });
  for (const piece of [text.slice(0, 5), text.slice(5)]) out({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: piece } } });
  out({ type: "result", subtype: "success", is_error: false, result: text, ...(schema ? { structured_output: { ok: true } } : {}) });
});
`;

beforeAll(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fake-claude-"));
  const bin = path.join(dir, "claude");
  fs.writeFileSync(bin, FAKE, { mode: 0o755 });
  process.env.CLAUDE_BIN = bin;
});

describe("Claude Code provider", () => {
  it("drops ANTHROPIC_* and nested-session vars from the child env", () => {
    const e = childEnv({ PATH: "/bin", ANTHROPIC_BASE_URL: "http://localhost:11434", ANTHROPIC_API_KEY: "x", CLAUDECODE: "1", HOME: "/h" } as unknown as NodeJS.ProcessEnv);
    expect(e).toEqual({ PATH: "/bin", HOME: "/h" });
  });

  it("reports installed and signed in", () => {
    const s = cliStatus(true);
    expect(s).toMatchObject({ installed: true, loggedIn: true, account: "me@example.com" });
  });

  it("streams text and never passes the Ollama base URL on", async () => {
    process.env.ANTHROPIC_BASE_URL = "http://localhost:11434";
    const pieces: string[] = [];
    const r = await runCli({ system: "Be brief", prompt: "Dylan", onText: (t) => pieces.push(t) });
    delete process.env.ANTHROPIC_BASE_URL;
    expect(r.text).toBe("Hello Dylan leaked= system=Be brief");
    expect(pieces.join("")).toBe(r.text);
  });

  it("returns structured output for a schema", async () => {
    const r = await runCli({ system: "s", prompt: "p", schema: { type: "object" } });
    expect(r.structured).toEqual({ ok: true });
  });

  it("explains a usage limit", async () => {
    process.env.FAKE_FAIL = "1";
    await expect(runCli({ system: "s", prompt: "p" })).rejects.toThrow(/usage limit/);
    delete process.env.FAKE_FAIL;
  });
});
