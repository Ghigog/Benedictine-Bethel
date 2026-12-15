import { DEPTHS, Depth, draftSyllabus } from "@/lib/server/generate";
import { courseProgress } from "@/lib/server/vault";
import { fail, ndjson } from "@/lib/server/http";
import { courseStanding, OPEN_COURSE_LIMIT } from "@/lib/server/plan";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { request?: string; subject?: string; material?: string; depth?: string; weeklyHours?: number; anyway?: boolean };
  // what the student wants to learn, in their own words, and any books or material they want it built on
  const request = String(b.request ?? b.subject ?? "").trim().slice(0, 2000);
  const material = String(b.material || "").trim().slice(0, 4000);
  if (request.length < 2) return fail("Say what you want to learn first.");
  // stability: with two courses open, a third is drafted only if you say so
  const open = courseStanding().open;
  if (open.length >= OPEN_COURSE_LIMIT && !b.anyway)
    return fail(`You have ${open.length} courses open: ${open.map((c) => c.name).join(", ")}. Finish one, pause one, or choose to draft another anyway.`, 409);
  const depth = (b.depth && b.depth in DEPTHS ? b.depth : "standard") as Depth;
  const weeklyHours = Math.min(40, Math.max(1, Number(b.weeklyHours) || 4));
  return ndjson(async (send) => {
    const course = await draftSyllabus({ request, material, depth, weeklyHours, onText: (t) => send({ type: "text", text: t }) });
    return { course: { slug: course.slug, name: course.name, modules: course.modules.map((m) => ({ number: m.number, numeral: m.numeral, title: m.title, subtitle: m.subtitle })), totalHours: course.totalHours, progress: courseProgress(course) } };
  });
}
