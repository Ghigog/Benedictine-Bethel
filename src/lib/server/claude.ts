import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { apiKey, getSettings } from "./settings";
import { epubText } from "./books";

export class NoKeyError extends Error {
  constructor() {
    super("No Claude API key yet. Add one in Settings.");
  }
}

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
type Content = Anthropic.Beta.Messages.BetaContentBlockParam[];

export function client(key = apiKey()): Anthropic {
  if (!key) throw new NoKeyError();
  // Always talk to Anthropic's API. ANTHROPIC_BASE_URL in the shell (often pointing at a local
  // model server for other tools) is ignored on purpose; BETHEL_API_BASE_URL overrides it if needed.
  return new Anthropic({ apiKey: key, authToken: null, baseURL: process.env.BETHEL_API_BASE_URL || "https://api.anthropic.com", maxRetries: 2, timeout: 15 * 60 * 1000 });
}

function model(): string {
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

/** Cheap call to check a key works. */
export async function testKey(key: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await client(key).models.list({ limit: 1 });
    return { ok: true };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, message: "That key was not accepted. Check you copied all of it." };
    if (e instanceof Anthropic.PermissionDeniedError) return { ok: false, message: "The key works but lacks permission. Check the workspace in the Console." };
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, message: "Couldn't reach Anthropic from the server. Check its internet access." };
    if (e instanceof Anthropic.APIError) return { ok: false, message: `Anthropic answered ${e.status}: ${e.message}` };
    return { ok: false, message: String(e) };
  }
}

export function friendlyError(e: unknown): string {
  if (e instanceof NoKeyError) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return "Your Claude API key was not accepted. Update it in Settings.";
  if (e instanceof Anthropic.RateLimitError) return "Claude is busy or your account hit a rate limit. Wait a minute and try again.";
  if (e instanceof Anthropic.BadRequestError && /credit|billing|balance/i.test(e.message)) return "Your Anthropic account is out of credit. Top up in the Console, then try again.";
  if (e instanceof Anthropic.APIError) return `Claude answered with an error (${e.status}). ${e.message}`;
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
