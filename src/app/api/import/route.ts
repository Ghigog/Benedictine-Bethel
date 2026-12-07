import { importGithub, importZip } from "@/lib/server/importer";
import { invalidateAssets } from "@/lib/server/assets";
import { fail, guard } from "@/lib/server/http";

export async function POST(req: Request) {
  const type = req.headers.get("content-type") || "";
  if (type.includes("multipart/form-data")) {
    const form = await req.formData();
    const f = form.get("zip");
    if (!f || typeof f === "string") return fail("Choose a .zip of your vault.");
    return guard(async () => {
      const r = await importZip(Buffer.from(await f.arrayBuffer()));
      invalidateAssets();
      return r;
    });
  }
  const { repo, branch, token } = (await req.json().catch(() => ({}))) as { repo?: string; branch?: string; token?: string };
  const m = String(repo || "").trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").match(/^[\w.-]+\/[\w.-]+$/);
  if (!m) return fail("Use the form owner/repository.");
  return guard(async () => {
    const r = await importGithub(m[0], String(branch || "main").trim() || "main", token ? String(token).trim() : undefined);
    invalidateAssets();
    return r;
  });
}
