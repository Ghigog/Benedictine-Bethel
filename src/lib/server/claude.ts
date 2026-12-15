import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { apiKey, getSettings, provider } from "./settings";
import { CliError, cliStatus, runCli } from "./cli";
import { epubText } from "./books";

export class NoKeyError extends Error {
  constructor(msg = "No Claude API key yet. Add one in Settings, or switch to Claude Code.") {
    super(msg);
  }
}

/** Ready to ask Claude: Claude Code installed and signed in, or an API key, depending on Settings. */
export function claudeReady(): boolean {
  return provider() === "cli" ? cliStatus().loggedIn : !!apiKey();
}

/** Content blocks flattened to text for Claude Code, which takes a plain prompt. */
function asText(content: Content): string {
  return content
    .map((b) => {
      if (b.type === "text") return b.text;
      if (b.type === "document") {
        const src = b.source as { type: string; data?: string };
        return src.type === "text" ? `<document title="${b.title || ""}">\n${src.data}\n</document>` : `(The book "${b.title || "untitled"}" is a PDF and can't be attached here.)`;
      }
      // Claude Code mode takes text only: say a picture was here, so nothing refers to one that is not there
      if (b.type === "image") return "(A picture belongs here, but pictures cannot be passed on in this mode. Go by the written record.)";
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
}

function historyText(h: Anthropic.Beta.Messages.BetaMessageParam[]): string {
  if (!h.length) return "";
  const turns = h.map((m) => `[${m.role === "user" ? "Student turn" : "Your earlier reply"}]\n${typeof m.content === "string" ? m.content : asText(m.content as Content)}`);
  return `The conversation so far:\n\n${turns.join("\n\n")}\n\n[Now the new turn]\n`;
}

function cliModel(): string | undefined {
  return getSettings().model || undefined;
}

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
type Content = Anthropic.Beta.Messages.BetaContentBlockParam[];

export function client(key = apiKey()): Anthropic {
  if (!key) throw new NoKeyError();
  // Always talk to Anthropic's API. ANTHROPIC_BASE_URL in the shell (often pointing at a local
  // model server for other tools) is ignored on purpose; BETHEL_API_BASE_URL overrides it if needed.
  return new Anthropic({ apiKey: key, authToken: null, baseURL: process.env.BETHEL_API_BASE_URL || "https://api.anthropic.com", maxRetries: 4, timeout: 15 * 60 * 1000 });
}

function model(): string {
  // API mode needs a model id; "" means "same as Claude Code" and falls back to Opus here
  return getSettings().model || "claude-opus-5-5";
}

/** Server-side refusal fallback where the model supports it (not Haiku). */
function fallbackParams(m: string): { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } {
  return /^claude-(opus|sonnet)-5-5/.test(m) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {};
}

function textOf(msg: Anthropic.Beta.Messages.BetaMessage): string {
  return msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

function check(msg: Anthropic.Beta.Messages.BetaMessage) {
  if (msg.stop_reason === "refusal") throw new Error("Claude declined this request. Try rewording it.");
  if (msg.stop_reason === "max_tokens") throw new Error("The answer was too long and got cut off. Try again, or narrow the request.");
}

/** Ask for JSON matching a schema (structured outputs). Streams under the hood to avoid timeouts. */
export async function generateJSON<T>(opts: {
  system: string;
  content: Content;
  schema: Record<string, unknown>;
  effort?: Effort;
  maxTokens?: number;
  onProgress?: (chars: number) => void;
  history?: Anthropic.Beta.Messages.BetaMessageParam[];
}): Promise<T> {
  if (provider() === "cli") {
    if (!cliStatus().loggedIn) throw new NoKeyError(notReadyMessage());
    let n = 0;
    const r = await runCli({
      system: opts.system,
      prompt: historyText(opts.history || []) + asText(opts.content),
      schema: opts.schema,
      model: cliModel(),
      effort: opts.effort ?? "medium",
      onText: opts.onProgress ? (t) => opts.onProgress!((n += t.length)) : undefined,
    });
    if (r.structured !== undefined && r.structured !== null) return r.structured as T;
    return JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as T;
  }
  const m = model();
  const stream = client().beta.messages.stream({
    model: m,
    max_tokens: opts.maxTokens ?? 32000,
    system: opts.system,
    cache_control: { type: "ephemeral" },
    messages: [...(opts.history || []), { role: "user", content: opts.content }],
    output_config: { effort: opts.effort ?? "medium", format: { type: "json_schema", schema: opts.schema } },
    ...fallbackParams(m),
  });
  let n = 0;
  if (opts.onProgress) stream.on("text", (t) => opts.onProgress!((n += t.length)));
  const msg = await stream.finalMessage();
  check(msg);
  return JSON.parse(textOf(msg)) as T;
}

/** Stream Markdown text, calling onText with each piece. Returns the whole text. */
export async function streamMarkdown(opts: { system: string; content: Content; effort?: Effort; maxTokens?: number; onText: (t: string) => void }): Promise<string> {
  if (provider() === "cli") {
    if (!cliStatus().loggedIn) throw new NoKeyError(notReadyMessage());
    const r = await runCli({ system: opts.system, prompt: asText(opts.content), model: cliModel(), effort: opts.effort ?? "high", onText: opts.onText });
    return r.text;
  }
  const m = model();
  const stream = client().beta.messages.stream({
    model: m,
    max_tokens: opts.maxTokens ?? 64000,
    system: opts.system,
    cache_control: { type: "ephemeral" },
    messages: [{ role: "user", content: opts.content }],
    output_config: { effort: opts.effort ?? "high" },
    ...fallbackParams(m),
  });
  stream.on("text", (t) => opts.onText(t));
  const msg = await stream.finalMessage();
  check(msg);
  return textOf(msg);
}

function notReadyMessage(): string {
  const s = cliStatus(true);
  if (!s.installed) return "Claude Code isn't installed on this computer. Install it and sign in, or use an API key in Settings.";
  return 'Claude Code isn\'t signed in. Run "claude" in a terminal and sign in, then try again.';
}

/** Cheap call to check a key works. */
export async function testKey(key: string): Promise<{ ok: true } | { ok: false; message: string }> {
  // A one-token message, so a key without credit or with a tight limit shows up now, not mid-course.
  try {
    await client(key).messages.create({ model: "claude-haiku-5-5", max_tokens: 1, messages: [{ role: "user", content: "Hi" }] });
    return { ok: true };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, message: "That key was not accepted. Check you copied all of it." };
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, message: "Couldn't reach Anthropic from the server. Check its internet access." };
    return { ok: false, message: friendlyError(e) };
  }
}

type ApiBody = { error?: { type?: string; message?: string; details?: { error_code?: string } } };

/** Turn an Anthropic error into a plain sentence, always keeping Anthropic's own words. */
export function friendlyError(e: unknown): string {
  if (e instanceof NoKeyError || e instanceof CliError) return e.message;
  if (e instanceof Anthropic.APIError) {
    console.error("[claude]", e.status, e.requestID, JSON.stringify(e.error));
    const body = (e.error || {}) as ApiBody;
    const type = body.error?.type || "";
    const code = body.error?.details?.error_code || "";
    const said = body.error?.message || e.message;
    const ref = [code && `code ${code}`, e.requestID && `request ${e.requestID}`].filter(Boolean).join(", ");
    const quote = (said ? ` Anthropic says: "${said}"` : "") + (ref ? ` (${ref})` : "");
    const wait = Number(e.headers?.get?.("retry-after"));
    if (e.status === 401 || type === "authentication_error") return `Your Claude API key was not accepted. Update it in Settings.${quote}`;
    if (e.status === 403 || type === "permission_error") return `Your API key isn't allowed to do this.${quote}`;
    if (/credit|billing|balance/i.test(said) || type === "billing_error")
      return `Your Anthropic API account is out of credit. API credit is separate from a Claude.ai or Claude Code plan: top it up at console.anthropic.com under Billing.${quote}`;
    if (code === "enforced_spend_limit_reached")
      return `Your Anthropic API account reached its monthly spend limit. Raise it at console.anthropic.com under Limits.${quote}`;
    if (e.status === 429 || type === "rate_limit_error")
      return `Your API key hit Anthropic's rate limit${wait ? `. Try again in about ${Math.ceil(wait)} seconds` : ". Wait a minute and try again"}.${quote}`;
    if (e.status === 529 || type === "overloaded_error") return "Claude is overloaded right now (that's on Anthropic's side, not your account). Try again in a minute.";
    if (e.status && e.status >= 500) return `Anthropic had a server error (${e.status}). Try again in a minute.${quote}`;
    return `Claude answered with an error${e.status ? ` (${e.status})` : ""}.${quote}`;
  }
  if (e instanceof Error) return e.message;
  return String(e);
}

/* ---------- prompts ---------- */

const PROMPT_DIR = path.join(process.cwd(), "prompts");

export function prompt(name: string): string {
  return fs.readFileSync(path.join(PROMPT_DIR, `${name}.md`), "utf8");
}

/** Attach the course's books: PDFs as documents, EPUBs as their plain text. */
export async function sourceBlocks(files: { name: string; full: string; title?: string; author?: string | null }[], budgetBytes = 24 * 1024 * 1024): Promise<Content> {
  const out: Content = [];
  let used = 0;
  for (const f of files) {
    const label = f.title ? `${f.title}${f.author ? `, by ${f.author}` : ""}` : f.name;
    if (/\.pdf$/i.test(f.name)) {
      const size = fs.statSync(f.full).size;
      if (used + size > budgetBytes) continue;
      used += size;
      out.push({ type: "document", title: label, source: { type: "base64", media_type: "application/pdf", data: fs.readFileSync(f.full).toString("base64") } });
    } else if (/\.epub$/i.test(f.name)) {
      const text = await epubText(f.full).catch(() => "");
      if (!text || used + text.length > budgetBytes) continue;
      used += text.length;
      out.push({ type: "document", title: label, source: { type: "text", media_type: "text/plain", data: text } });
    }
  }
  return out;
}
