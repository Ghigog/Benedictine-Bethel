import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { COURSES, SOURCES, vaultDir } from "./paths";
import { UNSORTED } from "./sources";
import { invalidateAssets } from "./assets";
import { allEvents, record } from "./events";
import { XP } from "../game";
import { listCourses } from "./vault";

const SKIP = /^(\.obsidian|\.git|\.trash|\.github|app|node_modules)(\/|$)/;

function keep(rel: string): boolean {
  if (!rel || rel.endsWith("/")) return false;
  if (SKIP.test(rel)) return false;
  if (rel.split("/").some((p) => p.startsWith(".") || p === "__MACOSX")) return false;
  return true;
}

function writeRel(rel: string, data: Buffer) {
  const root = vaultDir();
  const full = path.resolve(root, rel);
  if (!full.startsWith(root + path.sep)) return; // zip-slip guard
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, data);
}

export type ImportResult = { files: number; courses: string[]; credited: number; sources: number; drawers: string[] };

type Entry = { rel: string; read: () => Promise<Buffer> | Buffer };

const SOURCE_OK = /\.(pdf|md|markdown|txt|png|jpe?g|webp|gif)$/i;
const clean = (seg: string) => seg.replace(/[^\w .()\-&,']/g, "_").trim().slice(0, 100) || "file";

/**
 * Two kinds of import:
 * - a study vault (it has 03_Courses): copied as is, and finished lessons are credited;
 * - anything else is a library of source material: every PDF, note, text or image is filed in
 *   the Archive, one drawer per top-level folder, ready for the Drafting Table.
 */
async function ingest(entries: Entry[]): Promise<ImportResult> {
  const kept = entries.filter((e) => keep(e.rel));
  const isVault = kept.some((e) => e.rel.startsWith(`${COURSES}/`));
  let files = 0;
  let sources = 0;
  const drawers = new Set<string>();
  for (const e of kept) {
    if (isVault) {
      writeRel(e.rel, await e.read());
      files++;
      continue;
    }
    if (!SOURCE_OK.test(e.rel)) continue;
    const parts = e.rel.split("/");
    const drawer = parts.length > 1 ? clean(parts[0]) : UNSORTED;
    const name = (parts.length > 1 ? parts.slice(1) : parts).map(clean).join(" - ");
    writeRel(`${SOURCES}/${drawer}/${name}`, await e.read());
    drawers.add(drawer);
    files++;
    sources++;
  }
  return { ...finish(files), sources, drawers: [...drawers].sort() };
}

/** Import from a .zip (GitHub archive, a zipped vault or a zipped folder of sources). */
export async function importZip(buf: Buffer): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  // GitHub archives and zipped folders wrap everything in one top folder: strip it
  const tops = new Set(names.map((n) => n.split("/")[0]));
  const strip = tops.size === 1 && names.every((n) => n.includes("/")) ? [...tops][0] + "/" : "";
  return ingest(names.map((n) => ({ rel: strip && n.startsWith(strip) ? n.slice(strip.length) : n, read: () => zip.files[n].async("nodebuffer") })));
}

/** Import from a folder on the server (development, or a vault checked out on the instance). */
export async function importFolder(dir: string): Promise<ImportResult> {
  const root = path.resolve(dir);
  const entries: Entry[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (e.isDirectory()) {
        if (!SKIP.test(rel + "/") && !e.name.startsWith(".")) walk(full);
      } else entries.push({ rel, read: () => fs.readFileSync(full) });
    }
  };
  walk(root);
  return ingest(entries);
}

export async function importGithub(repo: string, branch = "", token?: string): Promise<ImportResult> {
  const clean = repo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(clean)) throw new Error("Use the form owner/repository.");
  const tok = token?.trim();
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "benedictine-bethel" };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const gh = (p: string) => fetch(`https://api.github.com${p}`, { headers, redirect: "follow" });

  // Check each step so the message says exactly what went wrong.
  if (tok) {
    const me = await gh("/user");
    if (me.status === 401) throw new Error("GitHub didn't accept the token. It may be mistyped, expired or revoked. Create a new one and paste it again.");
  }
  const info = await gh(`/repos/${clean}`);
  if (info.status === 403 && info.headers.get("x-ratelimit-remaining") === "0")
    throw new Error(tok ? "GitHub's rate limit is used up for now. Try again in an hour." : "GitHub's limit for requests without a token is used up. Add a token, or try again in an hour.");
  if (info.status === 404 || info.status === 403) {
    if (!tok) throw new Error(`GitHub can't find ${clean}. If it's private, add a token with read access to it.`);
    throw new Error(
      `The token works, but it can't see ${clean}. In the token's settings, set Resource owner to ${clean.split("/")[0]}, choose "Only select repositories" and add ${clean.split("/")[1]}, and give Repository permissions > Contents: Read-only. Also check the spelling of the repository name.`,
    );
  }
  if (!info.ok) throw new Error(`GitHub answered ${info.status} when looking up ${clean}. Try again in a minute.`);
  const meta = (await info.json()) as { default_branch?: string };
  const ref = branch.trim() || meta.default_branch || "main";

  const br = await gh(`/repos/${clean}/branches/${encodeURIComponent(ref)}`);
  if (br.status === 404) throw new Error(`${clean} has no branch called "${ref}". Its main branch is "${meta.default_branch}". Leave the branch box empty to use it.`);

  const res = await gh(`/repos/${clean}/zipball/${encodeURIComponent(ref)}`);
  if (res.status === 404 || res.status === 403)
    throw new Error(`The token can see ${clean} but can't download its files. Give it Repository permissions > Contents: Read-only.`);
  if (!res.ok) throw new Error(`GitHub answered ${res.status} when downloading ${clean}. Try again in a minute.`);
  return importZip(Buffer.from(await res.arrayBuffer()));
}

/** Give credit for work already done in Obsidian, once, dated by each lesson's deadline. */
function finish(files: number): Omit<ImportResult, "sources" | "drawers"> {
  invalidateAssets();
  const courses = listCourses();
  const seen = new Set(allEvents().filter((e) => e.lesson).map((e) => e.lesson));
  let credited = 0;
  for (const c of courses)
    for (const m of c.modules)
      for (const l of m.lessons) {
        if (!l.completed || seen.has(l.id)) continue;
        const ts = `${l.deadline || "2026-01-01"}T20:00:00`;
        const verdict = l.verdict || "Pass";
        const meta = { imported: true };
        record("read", { course: c.name, lesson: l.id, xp: XP.read, ts, meta });
        record("exercise", { course: c.name, lesson: l.id, xp: XP.exercise, ts, meta });
        record("viva", { course: c.name, lesson: l.id, xp: verdict === "Pass with Distinction" ? XP.distinction : XP.pass, ts, meta: { ...meta, verdict } });
        credited++;
      }
  return { files, courses: courses.map((c) => c.name), credited };
}
