import matter from "gray-matter";

export type Front = Record<string, unknown>;

export function parseDoc(text: string): { data: Front; body: string } {
  try {
    const m = matter(text);
    return { data: (m.data || {}) as Front, body: m.content };
  } catch {
    return { data: {}, body: text };
  }
}

function fmtValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean" || typeof v === "number") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v);
  return /^[\w .\-/()]*$/.test(s) && !/^\d+$/.test(s) ? s : JSON.stringify(s);
}

/**
 * Set one top-level YAML key in place, keeping the rest of the file byte for byte.
 * Obsidian is picky about frontmatter, so we never re-serialise the whole block.
 */
export function setField(text: string, key: string, value: unknown): string {
  const line = `${key}: ${fmtValue(value)}`.trimEnd();
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) return `---\n${line}\n---\n${text}`;
  const lines = m[1].split(/\r?\n/);
  const re = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:`);
  const i = lines.findIndex((l) => re.test(l));
  if (i >= 0) {
    // drop any indented continuation lines (lists) that belonged to the old value
    let j = i + 1;
    while (j < lines.length && (/^\s+\S/.test(lines[j]) || /^- /.test(lines[j]))) j++;
    lines.splice(i, j - i, line);
  } else lines.push(line);
  return text.replace(m[0], `---\n${lines.join("\n")}\n---${m[2]}`);
}

export function asDate(v: unknown): string | null {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

export function asNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}

/** Obsidian wikilink value like "[[civilization_1_1.png]]" -> "civilization_1_1.png" */
export function wikiTarget(v: unknown): string | null {
  if (!v) return null;
  const s = String(v);
  const m = s.match(/\[\[([^\]|#]+)/);
  return (m ? m[1] : s).trim() || null;
}
