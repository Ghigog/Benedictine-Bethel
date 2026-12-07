import { addDays, parseYmd, weekday } from "./dates";

/* Pure game rules, shared by server and tests. */

export const XP = { read: 40, exercise: 80, pass: 120, distinction: 180, module: 200, course: 1000, created: 60 } as const;

export const RANKS: [number, string][] = [
  [1, "Novice"], [3, "Student"], [6, "Scholar"], [10, "Adept"], [15, "Lecturer"], [20, "Professor"], [30, "Magister"],
];

/** Total XP needed to reach a level. L2 = 100, L3 = 300, L4 = 600, L7 = 2100, L10 = 4500. */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelFor(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const rank = [...RANKS].reverse().find(([l]) => level >= l)![1];
  return { level, rank, into: xp - base, need: next - base, pct: Math.round(((xp - base) / (next - base)) * 100), next };
}

/** Monday-based week key, so each week grants one free skipped day. */
function weekKey(d: string): string {
  const wd = (weekday(d) + 6) % 7;
  return addDays(d, -wd);
}

/**
 * Study streak with shields: one missed day per week is forgiven automatically.
 * Today not studied yet does not break anything.
 */
export function streak(activeDays: Set<string>, today: string): { days: number; shieldsUsed: number; alive: boolean } {
  let d = activeDays.has(today) ? today : addDays(today, -1);
  let days = 0;
  let shieldsUsed = 0;
  let pending = 0;
  const usedWeeks = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    if (activeDays.has(d)) {
      days++;
      shieldsUsed += pending;
      pending = 0;
    } else {
      const wk = weekKey(d);
      if (usedWeeks.has(wk)) break;
      usedWeeks.add(wk);
      pending++;
    }
    d = addDays(d, -1);
  }
  return { days, shieldsUsed, alive: days > 0 };
}

export type Stamp = { date: string; letter: string; state: "ink" | "gold" | "rest" | "empty" | "today" | "todayDone" };

export function weekStamps(activeDays: Set<string>, goldDays: Set<string>, today: string, studyDays: number[]): Stamp[] {
  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const out: Stamp[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i);
    const wd = parseYmd(date).getDay();
    let state: Stamp["state"];
    if (date === today) state = goldDays.has(date) ? "gold" : activeDays.has(date) ? "todayDone" : "today";
    else if (goldDays.has(date)) state = "gold";
    else if (activeDays.has(date)) state = "ink";
    else state = studyDays.includes(wd) ? "empty" : "rest";
    out.push({ date, letter: letters[wd], state });
  }
  return out;
}

export type SealDef = { id: string; name: string; hint: string; glyph: string };

export const SEALS: SealDef[] = [
  { id: "first-lesson", name: "First Lesson", hint: "Pass your first Viva Voce.", glyph: "I" },
  { id: "first-distinction", name: "First Distinction", hint: "Earn a Pass with Distinction.", glyph: "★" },
  { id: "module", name: "Module Master", hint: "Finish every lesson in a module.", glyph: "M" },
  { id: "streak-7", name: "Week of Study", hint: "Keep a 7 day streak.", glyph: "7" },
  { id: "streak-30", name: "Month of Study", hint: "Keep a 30 day streak.", glyph: "30" },
  { id: "mornings", name: "Early Riser", hint: "Study before 9 am on five days.", glyph: "☀" },
  { id: "return", name: "Welcome Back", hint: "Come back after a break and study.", glyph: "↺" },
  { id: "architect", name: "Architect", hint: "Draft a new course.", glyph: "△" },
  { id: "course", name: "Graduate", hint: "Complete a whole course.", glyph: "◎" },
];

/** Days away after which the app greets you as returning (and offers the Return bonus). */
export const RETURN_AFTER_DAYS = 3;
