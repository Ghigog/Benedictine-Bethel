import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { vaultDir } from "./paths";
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

export type ImportResult = { files: number; courses: string[]; credited: number };

/** Import an Obsidian vault from a .zip (GitHub archive or a zipped vault folder). */
export async function importZip(buf: Buffer): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  // GitHub archives and zipped folders wrap everything in one top folder: strip it
  const tops = new Set(names.map((n) => n.split("/")[0]));
  const strip = tops.size === 1 && names.every((n) => n.includes("/")) ? [...tops][0] + "/" : "";
  let files = 0;
  for (const n of names) {
    const rel = strip && n.startsWith(strip) ? n.slice(strip.length) : n;
    if (!keep(rel)) continue;
    writeRel(rel, await zip.files[n].async("nodebuffer"));
    files++;
  }
  return finish(files);
}

/** Import from a folder on the server (development, or a vault checked out on the instance). */
export function importFolder(dir: string): ImportResult {
  const root = path.resolve(dir);
  let files = 0;
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (e.isDirectory()) {
        if (!SKIP.test(rel + "/") && !e.name.startsWith(".")) walk(full);
      } else if (keep(rel)) {
        writeRel(rel, fs.readFileSync(full));
        files++;
      }
    }
  };
  walk(root);
  return finish(files);
}

export async function importGithub(repo: string, branch = "main", token?: string): Promise<ImportResult> {
  const clean = repo.replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(clean)) throw new Error("Use the form owner/repository.");
  const url = `https://api.github.com/repos/${clean}/zipball/${encodeURIComponent(branch)}`;
  const res = await fetch(url, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "study-app", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(res.status === 404 ? "Repository not found. If it's private, add a GitHub token." : `GitHub answered ${res.status}.`);
  return importZip(Buffer.from(await res.arrayBuffer()));
}

/** Give credit for work already done in Obsidian, once, dated by each lesson's deadline. */
function finish(files: number): ImportResult {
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
