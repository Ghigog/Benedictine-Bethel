import { DEPTHS, Depth, draftSyllabus } from "@/lib/server/generate";
import { courseProgress } from "@/lib/server/vault";
import { fail, ndjson } from "@/lib/server/http";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { subject?: string; depth?: string; weeklyHours?: number; sources?: string[] };
  const subject = String(b.subject || "").trim().slice(0, 300);
  if (subject.length < 2) return fail("Name a subject first.");
  const depth = (b.depth && b.depth in DEPTHS ? b.depth : "standard") as Depth;
  const weeklyHours = Math.min(40, Math.max(1, Number(b.weeklyHours) || 4));
  const sourceRels = Array.isArray(b.sources) ? b.sources.map(String).slice(0, 40) : [];
  return ndjson(async (send) => {
    const course = await draftSyllabus({ subject, depth, weeklyHours, sourceRels, onText: (t) => send({ type: "text", text: t }) });
    return { course: { slug: course.slug, name: course.name, modules: course.modules.map((m) => ({ number: m.number, numeral: m.numeral, title: m.title, subtitle: m.subtitle })), totalHours: course.totalHours, progress: courseProgress(course) } };
  });
}
