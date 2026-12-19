import { getDb } from "./db";

export type Settings = {
  studyDays: number[]; // 0 = Sunday
  weeklyHours: number;
  /** When a study day's session starts, in minutes after midnight. Only shown on the Study calendar; the plan counts days, not hours of the day. */
  studyStart: number;
  model: string; // "" = same as Claude Code (API mode falls back to Opus)
  provider: "cli" | "api";
  activeCourses: string[]; // course folder names, in rotation order; empty = all
  laidDown: string[]; // paused courses (folder names; the old name is kept so saved settings still load): kept whole, out of the plan, resumable
  name: string;
  onboarded: boolean;
};

export const MODELS = [
  { id: "", label: "Same as Claude Code", note: "Whatever model your Claude Code uses." },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", note: "The best teacher. Recommended." },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", note: "Quicker and cheaper." },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", note: "Fastest and cheapest. Lighter lessons." },
];

const DEFAULTS: Settings = {
  studyDays: [1, 3, 6],
  weeklyHours: 4,
  studyStart: 16 * 60,
  model: "",
  provider: "api",
  activeCourses: [],
  laidDown: [],
  name: "Dylan",
  onboarded: false,
};

export function getSettings(): Settings {
  const rows = getDb().prepare(`SELECT key, value FROM settings WHERE key NOT LIKE 'secret:%'`).all() as {
    key: string;
    value: string;
  }[];
  const s: Record<string, unknown> = { ...DEFAULTS };
  for (const r of rows) {
    try {
      s[r.key] = JSON.parse(r.value);
    } catch {
      /* ignore */
    }
  }
  return s as Settings;
}

export function saveSettings(patch: Partial<Settings>) {
  const stmt = getDb().prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
  for (const [k, v] of Object.entries(patch)) {
    if (!(k in DEFAULTS)) continue;
    stmt.run(k, JSON.stringify(v));
  }
}

export function getSecret(name: string): string | null {
  const r = getDb().prepare(`SELECT value FROM settings WHERE key = ?`).get(`secret:${name}`) as { value: string } | undefined;
  return r ? r.value : null;
}

export function setSecret(name: string, value: string | null) {
  if (value === null) getDb().prepare(`DELETE FROM settings WHERE key = ?`).run(`secret:${name}`);
  else
    getDb()
      .prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
      .run(`secret:${name}`, value);
}

/** The key saved in Settings wins; BETHEL_ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY) is the fallback. */
export function apiKey(): string | null {
  return getSecret("anthropic_api_key") || process.env.BETHEL_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || null;
}

/** Where Claude calls go: an API key (default, works hosted) or the Claude Code CLI on this computer. */
export function provider(): "cli" | "api" {
  return getSettings().provider === "cli" ? "cli" : "api";
}
