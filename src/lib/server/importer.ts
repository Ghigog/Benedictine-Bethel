import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { SOURCES, vaultDir } from "./paths";
import { UNSORTED } from "./sources";
import { BOOK, readBookMeta } from "./books";
import { invalidateAssets } from "./assets";
import { allEvents, record } from "./events";
import { XP } from "../game";
import { listCourses } from "./vault";
import { COURSES, ASSETS } from "./paths";

const SKIP = /^(\.obsidian|\.git|\.trash|\.github|node_modules)(\/|$)/;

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

export type ImportKind = "books" | "vault";
export type ImportResult = {
  kind: ImportKind;
  books: number;
  titles: string[];
  // vault imports
  courses?: string[];
  skipped?: string[];
  lessons?: number;
  credited?: number;
};

type Entry = { rel: string; read: () => Promise<Buffer> | Buffer };

const clean = (seg: string) => seg.replace(/[^\w .()\-&,']/g, "_").trim().slice(0, 100) || "file";

/**
 * Imports bring in books only: every PDF and EPUB, wherever it sits in the repo, lands in the
 * Library drawer of the Archive with its title and author. Notes, images, scripts and the rest
 * are left behind. Courses only ever come from the Drafting Table.
 */
async function ingest(entries: Entry[]): Promise<ImportResult> {
  const seen = new Map<string, string>(); // file name -> source path in this import
  const books: { title: string; author: string | null }[] = [];
  for (const e of entries) {
    if (!keep(e.rel) || !BOOK.test(e.rel)) continue;
    let name = clean(e.rel.split("/").pop()!);
    if (seen.has(name) && seen.get(name) !== e.rel) {
      const ext = path.extname(name);
      name = `${name.slice(0, -ext.length)} (${clean(e.rel.split("/").slice(-2, -1)[0] || "2")})${ext}`;
    }
    seen.set(name, e.rel);
    const rel = `${SOURCES}/${UNSORTED}/${name}`;
    writeRel(rel, await e.read());
    books.push(await readBookMeta(rel, path.join(vaultDir(), rel)));
  }
  invalidateAssets();
  return { kind: "books", books: books.length, titles: books.map((b) => b.title).slice(0, 50) };
}

/**
 * Vault imports bring in an Obsidian study vault's courses: everything under 03_Courses (syllabi, module
 * folders, lessons with their exercises, Viva Voce notes, canvases) and the images in 05_Assets. A course
 * the app already has is left alone. Lessons marked completed are credited once, dated by their deadline.
 * Prompts, templates and docs stay behind: the app ships its own copies.
 */
async function ingestVault(entries: Entry[]): Promise<ImportResult> {
  const existing = new Set(listCourses().map((c) => c.name.toLowerCase()));
  const brought = new Set<string>();
  const skipped = new Set<string>();
  for (const e of entries) {
    if (!keep(e.rel)) continue;
    const parts = e.rel.split("/");
    if (parts[0] === COURSES && parts.length >= 3) {
      const course = parts[1];
      if (existing.has(course.toLowerCase())) {
        skipped.add(course);
        continue;
      }
      brought.add(course);
      writeRel(e.rel, await e.read());
    } else if (parts[0] === ASSETS && parts.length >= 2) {
      writeRel(e.rel, await e.read());
    }
  }
  if (!brought.size && !skipped.size) throw new Error(`No courses there. I look for course folders inside ${COURSES}, like an Obsidian study vault has.`);
  invalidateAssets();

  // credit work already done in Obsidian, once
  const seen = new Set(allEvents().filter((e) => e.lesson).map((e) => e.lesson));
  let lessons = 0;
  let credited = 0;
  for (const c of listCourses().filter((c) => brought.has(c.name)))
    for (const m of c.modules)
      for (const l of m.lessons) {
        lessons++;
        if (!l.completed || seen.has(l.id)) continue;
        const ts = `${l.deadline || new Date().toISOString().slice(0, 10)}T20:00:00`;
        const verdict = l.verdict || "Pass";
        const meta = { imported: true };
        record("read", { course: c.name, lesson: l.id, xp: XP.read, ts, meta });
        record("exercise", { course: c.name, lesson: l.id, xp: XP.exercise, ts, meta });
        record("viva", { course: c.name, lesson: l.id, xp: verdict === "Pass with Distinction" ? XP.distinction : XP.pass, ts, meta: { ...meta, verdict } });
        credited++;
      }
  return { kind: "vault", books: 0, titles: [], courses: [...brought].sort(), skipped: [...skipped].sort(), lessons, credited };
}

const run = (kind: ImportKind, entries: Entry[]) => (kind === "vault" ? ingestVault(entries) : ingest(entries));

/** Import from a .zip (a GitHub archive or a zipped folder of books). */
export async function importZip(buf: Buffer, kind: ImportKind = "books"): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  // GitHub archives and zipped folders wrap everything in one top folder: strip it
  const tops = new Set(names.map((n) => n.split("/")[0]));
  const strip = tops.size === 1 && names.every((n) => n.includes("/")) ? [...tops][0] + "/" : "";
  return run(kind, names.map((n) => ({ rel: strip && n.startsWith(strip) ? n.slice(strip.length) : n, read: () => zip.files[n].async("nodebuffer") })));
}

/** Import from a folder on the server (development, or books checked out on the instance). */
export async function importFolder(dir: string, kind: ImportKind = "books"): Promise<ImportResult> {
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
  return run(kind, entries);
}

export async function importGithub(repo: string, branch = "", token?: string, kind: ImportKind = "books"): Promise<ImportResult> {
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
  return importZip(Buffer.from(await res.arrayBuffer()), kind);
}
