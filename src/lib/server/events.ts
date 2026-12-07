import { getDb } from "./db";
import { ymd } from "../dates";
import { levelFor, RETURN_AFTER_DAYS, streak, weekStamps, XP } from "../game";
import { daysBetween } from "../dates";

export type EventType = "read" | "exercise" | "viva" | "module" | "course" | "return" | "created" | "imported" | "seal";

export type GameEvent = { id: number; ts: string; type: EventType; course: string | null; lesson: string | null; xp: number; meta: Record<string, unknown> | null };

function rows(sql: string, ...args: unknown[]): GameEvent[] {
  return (getDb().prepare(sql).all(...args) as (Omit<GameEvent, "meta"> & { meta: string | null })[]).map((r) => ({
    ...r,
    meta: r.meta ? JSON.parse(r.meta) : null,
  }));
}

export function allEvents(): GameEvent[] {
  return rows(`SELECT * FROM events ORDER BY ts ASC, id ASC`);
}

export function lessonEvents(lesson: string): GameEvent[] {
  return rows(`SELECT * FROM events WHERE lesson = ? ORDER BY ts ASC`, lesson);
}

export function hasEvent(type: EventType, lesson: string | null): boolean {
  return !!getDb().prepare(`SELECT 1 FROM events WHERE type = ? AND lesson IS ?`).get(type, lesson);
}

/** Local timestamp "YYYY-MM-DDTHH:MM:SS" so day boundaries follow the server's clock. */
export function nowTs(d = new Date()): string {
  return `${ymd(d)}T${d.toTimeString().slice(0, 8)}`;
}

/**
 * Record an event. If you were away for a while, the first real study event
 * of the comeback earns double XP (the Return bonus) and a Welcome Back seal.
 */
export function record(type: EventType, opts: { course?: string | null; lesson?: string | null; xp?: number; meta?: Record<string, unknown>; ts?: string } = {}) {
  const ts = opts.ts || nowTs();
  let xp = opts.xp ?? 0;
  let bonus = false;
  if (!opts.ts && xp > 0 && ["read", "exercise", "viva"].includes(type)) {
    const r = returnState();
    if (r.returning) {
      bonus = true;
      xp *= 2;
      getDb().prepare(`INSERT INTO events (ts, type, xp, meta) VALUES (?, 'return', 0, ?)`).run(ts, JSON.stringify({ awayDays: r.awayDays }));
    }
  }
  getDb()
    .prepare(`INSERT INTO events (ts, type, course, lesson, xp, meta) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(ts, type, opts.course ?? null, opts.lesson ?? null, xp, opts.meta ? JSON.stringify({ ...opts.meta, ...(bonus ? { returnBonus: true } : {}) }) : bonus ? JSON.stringify({ returnBonus: true }) : null);
  return { xp, bonus };
}

const STUDY_TYPES = new Set(["read", "exercise", "viva", "module", "course", "created"]);

export function activeDays(events = allEvents()): Set<string> {
  return new Set(events.filter((e) => STUDY_TYPES.has(e.type)).map((e) => e.ts.slice(0, 10)));
}

export function lastStudyDay(events = allEvents()): string | null {
  const s = [...activeDays(events)].sort();
  return s.length ? s[s.length - 1] : null;
}

/** Are we coming back after a break? Only counts once there is some history. */
export function returnState(today = ymd(new Date())): { returning: boolean; awayDays: number } {
  const events = allEvents();
  const last = lastStudyDay(events);
  if (!last) return { returning: false, awayDays: 0 };
  const away = daysBetween(last, today);
  // a return bonus already claimed today closes the window
  const claimed = events.some((e) => e.type === "return" && e.ts.slice(0, 10) === today);
  return { returning: away >= RETURN_AFTER_DAYS && !claimed, awayDays: away };
}

export function profile(studyDays: number[], today = ymd(new Date())) {
  const events = allEvents();
  const xp = events.reduce((a, e) => a + e.xp, 0);
  const days = activeDays(events);
  const gold = new Set(events.filter((e) => e.type === "viva" && e.meta?.verdict === "Pass with Distinction").map((e) => e.ts.slice(0, 10)));
  const st = streak(days, today);
  const passed = events.filter((e) => e.type === "viva" && e.meta?.verdict && e.meta.verdict !== "Re-examine");
  const seals = new Set(events.filter((e) => e.type === "seal").map((e) => String(e.meta?.id)));
  // derive seals that follow from history
  if (passed.length) seals.add("first-lesson");
  if (passed.some((e) => e.meta?.verdict === "Pass with Distinction")) seals.add("first-distinction");
  if (events.some((e) => e.type === "module")) seals.add("module");
  if (events.some((e) => e.type === "course")) seals.add("course");
  if (events.some((e) => e.type === "created")) seals.add("architect");
  if (events.some((e) => e.type === "return")) seals.add("return");
  if (st.days >= 7) seals.add("streak-7");
  if (st.days >= 30) seals.add("streak-30");
  const mornings = new Set(events.filter((e) => STUDY_TYPES.has(e.type) && !e.meta?.imported && e.ts.slice(11, 13) < "09").map((e) => e.ts.slice(0, 10)));
  if (mornings.size >= 5) seals.add("mornings");
  return {
    xp,
    level: levelFor(xp),
    streak: st,
    stamps: weekStamps(days, gold, today, studyDays),
    lessonsPassed: passed.length,
    seals,
    studyDayCount: days.size,
    ret: returnState(today),
  };
}

export { XP };
