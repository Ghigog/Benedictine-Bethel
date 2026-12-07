import { addDays, weekday } from "./dates";

/* HORARIUM, done by the app itself: deterministic, always drawn from today,
   so nothing is ever "behind". Pure function: easy to test. */

export type TaskKind = "study" | "viva" | "unlock";

export type PlanTask = {
  course: string;
  courseSlug: string;
  color: string;
  kind: TaskKind;
  lessonId: string | null;
  module: number;
  title: string;
  hours: number;
};

export type Session = PlanTask & { date: string; minutes: number; part: number; parts: number };

export type PlanInput = {
  today: string;
  studyDays: number[];
  weeklyHours: number;
  queues: PlanTask[][]; // one ordered queue per active course, in rotation order
  horizonDays?: number;
};

const MIN_SLOT = 0.25; // hours

export function buildPlan(input: PlanInput): { sessions: Session[]; finish: Record<string, string> } {
  const days = input.studyDays.length ? [...new Set(input.studyDays)] : [1, 3, 6];
  const perDay = Math.max(0.5, input.weeklyHours / days.length);
  const queues = input.queues.map((q) => q.map((t) => ({ ...t, left: t.hours, parts: Math.max(1, Math.ceil(t.hours / perDay - 1e-9)), part: 0 })));
  const sessions: Session[] = [];
  const finish: Record<string, string> = {};
  // a viva waits until the day after its lesson's study is finished (overnight recovery)
  const studyDone: Record<string, string> = {};
  let dayIndex = 0;
  const horizon = input.horizonDays ?? 730;
  for (let i = 0; i < horizon && queues.some((q) => q.length); i++) {
    const date = addDays(input.today, i);
    if (!days.includes(weekday(date))) continue;
    let cap = perDay;
    const n = queues.length;
    for (let k = 0; k < n && cap >= MIN_SLOT; k++) {
      const q = queues[(dayIndex + k) % n];
      while (q.length && cap >= MIN_SLOT) {
        const t = q[0];
        if (t.kind === "viva" && t.lessonId && studyDone[t.lessonId] === date) break;
        let take = Math.min(t.left, cap);
        if (t.left - take < MIN_SLOT) take = t.left; // don't leave a crumb for another day
        t.left = +(t.left - take).toFixed(3);
        t.part++;
        cap = Math.max(0, +(cap - take).toFixed(3));
        sessions.push({
          course: t.course, courseSlug: t.courseSlug, color: t.color, kind: t.kind, lessonId: t.lessonId, module: t.module,
          title: t.title, hours: t.hours, date, minutes: Math.round(take * 60), part: t.part, parts: Math.max(t.parts, t.part),
        });
        if (t.left <= 1e-6) {
          q.shift();
          finish[`course:${t.courseSlug}`] = date;
          if (t.lessonId) {
            if (t.kind === "study") studyDone[t.lessonId] = date;
            finish[t.lessonId] = date;
          }
        } else break; // continue this task on the next study day
      }
    }
    dayIndex++;
  }
  // fix up "part x of y" now that we know the real split
  const counts = new Map<string, number>();
  for (const s of sessions) counts.set(key(s), (counts.get(key(s)) || 0) + 1);
  for (const s of sessions) s.parts = counts.get(key(s))!;
  return { sessions, finish };
}

function key(s: PlanTask) {
  return `${s.courseSlug}|${s.kind}|${s.lessonId}|${s.module}`;
}
