import { getCourse } from "@/lib/server/vault";
import { fail } from "@/lib/server/http";
import { clearJob, getJob, startJob, watchJob } from "@/lib/server/jobs";
import { lessonsToUpdate, updateKey, updateModule } from "@/lib/server/update";

/** Bring a module's lessons that predate the current rules, and are not yet passed, up to them. Runs on the server once started. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const course = getCourse(slug);
  if (!course) return fail("Course not found.", 404);
  const { module } = (await req.json().catch(() => ({}))) as { module?: number };
  const mod = course.modules.find((m) => m.number === Number(module));
  if (!mod) return fail("Which module?");
  const key = updateKey(slug, mod.number);
  if (getJob(key)?.status !== "running") {
    if (!lessonsToUpdate(mod).length) return fail("Every lesson in this module is already up to date or passed.");
    clearJob(key);
    startJob(key, async (send) => {
      const r = await updateModule(slug, mod.number, (e) => send(e));
      return { module: mod.number, lessons: r.updated.map((title) => ({ title })), noExercise: r.noExercise };
    });
  }
  return watchJob(key);
}

/** Follow an update that's under way. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const n = Number(new URL(req.url).searchParams.get("module"));
  if (!n) return fail("Which module?");
  return watchJob(updateKey(slug, n));
}

/** Dismiss a finished or failed update once it has been seen. */
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const n = Number(new URL(req.url).searchParams.get("module"));
  if (n) clearJob(updateKey(slug, n));
  return Response.json({ ok: true });
}
