import fs from "node:fs";
import path from "node:path";
import { safeVaultPath, SOURCES, toRel } from "./paths";
import { BOOK, moveBookMeta, readBookMeta, storedBookMeta } from "./books";

/* Sources are books: PDF and EPUB files, each with a title and an author. They live in
   06_Sources/<drawer>/, where a drawer is "Library" or the course they were given to. */

export type Source = { name: string; course: string; rel: string; full: string; size: number; kind: "pdf" | "epub"; added: string; title: string; author: string | null };

export const UNSORTED = "Library";

export function listSources(course?: string): Source[] {
  const root = safeVaultPath(SOURCES);
  if (!fs.existsSync(root)) return [];
  const out: Source[] = [];
  for (const c of fs.readdirSync(root)) {
    if (course && c !== course) continue;
    const dir = path.join(root, c);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      const st = fs.statSync(full);
      if (!st.isFile() || !BOOK.test(f)) continue;
      const rel = toRel(full);
      const { meta } = storedBookMeta(rel, full);
      out.push({ name: f, course: c, rel, full, size: st.size, kind: /\.epub$/i.test(f) ? "epub" : "pdf", added: st.mtime.toISOString(), title: meta.title, author: meta.author });
    }
  }
  return out.sort((a, b) => b.added.localeCompare(a.added));
}

export function safeName(name: string): string {
  return path.basename(name).replace(/[^\w .()\-&,']/g, "_").slice(0, 120) || "file";
}

/** Read title and author for any book that hasn't been read yet (new files, older imports). */
export async function ensureBookMeta(): Promise<void> {
  for (const s of listSources()) if (!storedBookMeta(s.rel, s.full).fresh) await readBookMeta(s.rel, s.full);
}

export async function saveSource(course: string, name: string, data: Buffer): Promise<Source> {
  if (!BOOK.test(name)) throw new Error("Add a book: a PDF or EPUB file.");
  const c = safeName(course || UNSORTED);
  const dir = safeVaultPath(`${SOURCES}/${c}`);
  fs.mkdirSync(dir, { recursive: true });
  let file = safeName(name);
  const ext = path.extname(file);
  const stem = file.slice(0, file.length - ext.length);
  for (let i = 2; fs.existsSync(path.join(dir, file)); i++) file = `${stem} (${i})${ext}`;
  fs.writeFileSync(path.join(dir, file), data);
  await readBookMeta(toRel(path.join(dir, file)), path.join(dir, file));
  return listSources(c).find((s) => s.name === file)!;
}

export function moveSource(rel: string, course: string) {
  const from = safeVaultPath(rel);
  if (!from.startsWith(safeVaultPath(SOURCES))) throw new Error("Not a source file");
  const dir = safeVaultPath(`${SOURCES}/${safeName(course)}`);
  fs.mkdirSync(dir, { recursive: true });
  const to = path.join(dir, path.basename(from));
  fs.renameSync(from, to);
  moveBookMeta(rel, toRel(to));
}

export function deleteSource(rel: string) {
  const full = safeVaultPath(rel);
  if (!full.startsWith(safeVaultPath(SOURCES))) throw new Error("Not a source file");
  fs.rmSync(full);
}
