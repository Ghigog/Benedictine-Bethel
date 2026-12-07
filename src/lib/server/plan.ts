import { ymd } from "../dates";
import { buildPlan, PlanTask, Session } from "../schedule";
import { allEvents, GameEvent } from "./events";
import { getSettings } from "./settings";
import { Course, courseProgress, Lesson, listCourses } from "./vault";

export type Stage = "read" | "exercise" | "viva" | "done";

export function lessonStage(l: Lesson, events: GameEvent[]): Stage {
  if (l.completed) return "done";
  const mine = events.filter((e) => e.lesson === l.id);
  const lastViva = [...mine].reverse().find((e) => e.type === "viva");
  if (lastViva && lastViva.meta?.verdict === "Re-examine") {
    // back to the bench: redo the exercise, then defend again
    const after = mine.filter((e) => e.ts > lastViva.ts);
    return after.some((e) => e.type === "exercise") ? "viva" : "exercise";
  }
  if (mine.some((e) => e.type === "exercise")) return "viva";
  if (mine.some((e) => e.type === "read")) return "exercise";
  return "read";
}

export function orderedCourses(courses = listCourses()): Course[] {
  const s = getSettings();
  const active = s.activeCourses.length ? courses.filter((c) => s.activeCourses.includes(c.name)) : courses;
  if (s.activeCourses.length) return [...active].sort((a, b) => s.activeCourses.indexOf(a.name) - s.activeCourses.indexOf(b.name));
  return [...active].sort((a, b) => courseProgress(b).done - courseProgress(a).done || a.name.localeCompare(b.name));
}

export function courseQueue(c: Course, events: GameEvent[]): PlanTask[] {
  const q: PlanTask[] = [];
  const base = { course: c.name, courseSlug: c.slug, color: c.color };
  let lastWithLessons = 0;
  for (const m of c.modules) {
    if (m.lessons.length) lastWithLessons = m.number;
    for (const l of m.lessons) {
      const st = lessonStage(l, events);
      if (st === "done") continue;
      const studyHours = Math.max(0.5, l.hours - 0.5);
      if (st === "read" || st === "exercise")
        q.push({ ...base, kind: "study", lessonId: l.id, module: m.number, title: l.title, hours: st === "read" ? studyHours : Math.max(0.5, +(studyHours * 0.6).toFixed(2)) });
      q.push({ ...base, kind: "viva", lessonId: l.id, module: m.number, title: l.title, hours: 0.5 });
    }
  }
  const next = c.modules.find((m) => m.number > lastWithLessons && m.lessons.length === 0);
  if (next) q.push({ ...base, kind: "unlock", lessonId: null, module: next.number, title: `Module ${next.numeral}: ${next.title}`, hours: 0.25 });
  return q;
}

export function currentPlan(today = ymd(new Date())): { sessions: Session[]; finish: Record<string, string>; courses: Course[] } {
  const s = getSettings();
  const courses = listCourses();
  const events = allEvents();
  const ordered = orderedCourses(courses);
  const queues = ordered.map((c) => courseQueue(c, events)).filter((q) => q.length);
  const plan = buildPlan({ today, studyDays: s.studyDays, weeklyHours: s.weeklyHours, queues });
  return { ...plan, courses };
}
