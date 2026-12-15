import { execFileSync, spawn } from "node:child_process";
import os from "node:os";

/**
 * Claude Code provider: runs the locally installed, signed-in `claude` CLI in headless mode,
 * so the app uses the student's Claude subscription instead of an API key.
 */

export class CliError extends Error {}

const bin = () => process.env.CLAUDE_BIN || "claude";

/** The child gets the server's environment minus anything that would redirect or re-authenticate it
 *  (ANTHROPIC_BASE_URL pointing at a local model server, a stray ANTHROPIC_API_KEY, nested-session flags). */
export function childEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const out = {} as NodeJS.ProcessEnv;
  for (const [k, v] of Object.entries(env)) {
    if (/^ANTHROPIC_/.test(k) || k === "CLAUDECODE" || k === "CLAUDE_CODE_ENTRYPOINT") continue;
    out[k] = v;
  }
  return out;
}

export type CliStatus = { installed: boolean; loggedIn: boolean; account?: string; version?: string; message?: string };

let cache: { at: number; s: CliStatus } | null = null;

/** Is Claude Code installed and signed in? Cached: a minute when ready, a few seconds when not. */
export function cliStatus(fresh = false): CliStatus {
  if (!fresh && cache && Date.now() - cache.at < (cache.s.loggedIn ? 60_000 : 5_000)) return cache.s;
  const opts = { env: childEnv(), cwd: os.tmpdir(), timeout: 15_000, encoding: "utf8" as const, stdio: ["ignore", "pipe", "pipe"] as ["ignore", "pipe", "pipe"] };
  let s: CliStatus;
  let version: string | undefined;
  try {
    version = execFileSync(bin(), ["--version"], opts).trim();
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    s = err.code === "ENOENT" ? { installed: false, loggedIn: false } : { installed: false, loggedIn: false, message: firstLine(err) };
    cache = { at: Date.now(), s };
    return s;
  }
  try {
    s = parseAuth(execFileSync(bin(), ["auth", "status"], opts), version);
  } catch (e) {
    const err = e as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    // signed out can mean a non-zero exit with JSON on stdout; anything we can't read, we let the real call decide
    try {
      s = parseAuth(String(err.stdout || ""), version);
    } catch {
      s = { installed: true, loggedIn: true, version, message: `Couldn't read "claude auth status": ${firstLine(err)}` };
    }
  }
  cache = { at: Date.now(), s };
  return s;
}

function firstLine(e: { stderr?: unknown; message?: string }): string {
  return String(e.stderr || e.message || e).trim().split("\n")[0].slice(0, 200);
}

function parseAuth(raw: string, version?: string): CliStatus {
  const j = JSON.parse(raw) as { loggedIn?: boolean; email?: string; account?: { email?: string }; authMethod?: string };
  return { installed: true, loggedIn: !!j.loggedIn, version, account: j.email || j.account?.email || (j.loggedIn ? j.authMethod : undefined) };
}

/** Open Claude Code's sign-in in the browser on the computer running the app. */
export function startLogin(): void {
  cache = null;
  const child = spawn(bin(), ["auth", "login"], { env: childEnv(), cwd: os.tmpdir(), detached: true, stdio: "ignore" });
  child.on("error", () => {});
  child.unref();
}

/** tools: built-in tools to switch on (none by default); allow: the permission rules that let them run without asking. */
export type CliRun = { system: string; prompt: string; schema?: Record<string, unknown>; model?: string; effort?: string; tools?: string[]; allow?: string[]; onText?: (t: string) => void };

/** One headless turn, with no tools unless o.tools names some. Streams text through onText; returns the final text and structured output. */
export function runCli(o: CliRun): Promise<{ text: string; structured?: unknown }> {
  const args = [
    "-p",
    "--output-format", "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--tools", (o.tools || []).join(","),
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--system-prompt", o.system,
  ];
  // anything not allowed here is refused: a headless run has no one to ask
  if (o.allow?.length) args.push("--allowedTools", o.allow.join(","));
  if (o.schema) args.push("--json-schema", JSON.stringify(o.schema));
  if (o.model) args.push("--model", o.model);
  if (o.effort) args.push("--effort", o.effort);

  return new Promise((resolve, reject) => {
    const child = spawn(bin(), args, { env: childEnv(), cwd: os.tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
    let buf = "";
    let err = "";
    let result: { is_error?: boolean; subtype?: string; result?: string; structured_output?: unknown; errors?: string[] } | null = null;
    let streamed = "";

    child.on("error", (e: NodeJS.ErrnoException) =>
      reject(new CliError(e.code === "ENOENT" ? "Claude Code isn't installed on this computer. Install it, sign in, then try again." : `Couldn't start Claude Code: ${e.message}`)),
    );
    child.stderr.on("data", (d) => (err += d));
    child.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let ev: { type?: string; event?: { type?: string; delta?: { type?: string; text?: string } } } & Record<string, unknown>;
        try {
          ev = JSON.parse(line);
        } catch {
          continue;
        }
        if (ev.type === "stream_event" && ev.event?.type === "content_block_delta" && ev.event.delta?.type === "text_delta" && ev.event.delta.text) {
          streamed += ev.event.delta.text;
          o.onText?.(ev.event.delta.text);
        } else if (ev.type === "result") result = ev as typeof result;
      }
    });
    child.on("close", (code) => {
      if (result && !result.is_error && (result.subtype === "success" || !result.subtype))
        return resolve({ text: result.result ?? streamed, structured: result.structured_output });
      const said = (result?.result || result?.errors?.join(" ") || err || `exit code ${code}`).trim().split("\n").slice(-3).join(" ");
      if (/log ?in|logged in|authenticat|invalid api key|oauth/i.test(said))
        return reject(new CliError(`Claude Code isn't signed in. Run "claude" in a terminal and sign in, then try again. Claude Code says: "${said}"`));
      if (/usage limit|rate limit|limit reached|resets? at/i.test(said))
        return reject(new CliError(`Your Claude plan's usage limit is reached for now. Claude Code says: "${said}"`));
      reject(new CliError(`Claude Code couldn't finish. It says: "${said}"`));
    });
    child.stdin.end(o.prompt);
  });
}
