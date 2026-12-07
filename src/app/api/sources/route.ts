import { deleteSource, listSources, moveSource, saveSource, UNSORTED } from "@/lib/server/sources";
import { fail, guard } from "@/lib/server/http";
import { invalidateAssets } from "@/lib/server/assets";

const MAX_FILE = 30 * 1024 * 1024;

export async function GET() {
  return guard(() => ({ sources: listSources().map(({ full: _f, ...s }) => s) }));
}

export async function POST(req: Request) {
  const form = await req.formData();
  const course = String(form.get("course") || UNSORTED);
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string" && f.size > 0);
  if (!files.length) return fail("Choose a file first.");
  if (files.some((f) => f.size > MAX_FILE)) return fail("Each file must be under 30 MB.");
  return guard(async () => {
    const saved = [];
    for (const f of files) {
      const { full: _f, ...s } = await saveSource(course, f.name, Buffer.from(await f.arrayBuffer()));
      saved.push(s);
    }
    invalidateAssets();
    return { saved };
  });
}

export async function PATCH(req: Request) {
  const { rel, course } = (await req.json().catch(() => ({}))) as { rel?: string; course?: string };
  if (!rel || !course) return fail("Missing file or drawer.");
  return guard(() => {
    moveSource(rel, course);
    return { ok: true };
  });
}

export async function DELETE(req: Request) {
  const { rel } = (await req.json().catch(() => ({}))) as { rel?: string };
  if (!rel) return fail("Missing file.");
  return guard(() => {
    deleteSource(rel);
    invalidateAssets();
    return { ok: true };
  });
}
