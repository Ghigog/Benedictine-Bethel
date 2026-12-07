import { unlockModule } from "@/lib/server/generate";
import { getCourse } from "@/lib/server/vault";
import { fail, ndjson } from "@/lib/server/http";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const course = getCourse(slug);
  if (!course) return fail("Course not found.", 404);
  const { module } = (await req.json().catch(() => ({}))) as { module?: number };
  const n = Number(module) || course.modules.find((m) => !m.lessons.length)?.number;
  if (!n) return fail("Every module already has lessons.");
  return ndjson(async (send) => {
    const files = await unlockModule(slug, n, (chars) => send({ type: "progress", chars }));
    const fresh = getCourse(slug)!;
    const mod = fresh.modules.find((m) => m.number === n)!;
    return { module: n, lessons: mod.lessons.map((l) => ({ id: l.id, title: l.title, hours: l.hours })), files: files.length };
  });
}
