import { DEPTHS, Depth, draftSyllabus } from "@/lib/server/generate";
import { courseProgress } from "@/lib/server/vault";
import { fail, ndjson } from "@/lib/server/http";
import { courseStanding, OPEN_COURSE_LIMIT } from "@/lib/server/plan";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { subject?: string; depth?: string; weeklyHours?: number; sources?: string[]; anyway?: boolean };
  const subject = String(b.subject || "").trim().slice(0, 300);
  if (subject.length < 2) return fail("Name a subject first.");
  // stability: with two courses open, a third is drafted only if you say so
  const open = courseStanding().open;
  if (open.length >= OPEN_COURSE_LIMIT && !b.anyway)
    return fail(`You have ${open.length} courses open: ${open.map((c) => c.name).join(", ")}. Finish one, lay one down, or choose to draft another anyway.`, 409);
  const depth = (b.depth && b.depth in DEPTHS ? b.depth : "standard") as Depth;
  const weeklyHours = Math.min(40, Math.max(1, Number(b.weeklyHours) || 4));
  const sourceRels = Array.isArray(b.sources) ? b.sources.map(String).slice(0, 40) : [];
  return ndjson(async (send) => {
    const course = await draftSyllabus({ subject, depth, weeklyHours, sourceRels, onText: (t) => send({ type: "text", text: t }) });
    return { course: { slug: course.slug, name: course.name, modules: course.modules.map((m) => ({ number: m.number, numeral: m.numeral, title: m.title, subtitle: m.subtitle })), totalHours: course.totalHours, progress: courseProgress(course) } };
  });
}
