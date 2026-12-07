import fs from "node:fs";
import path from "node:path";
import { safeVaultPath, SOURCES, toRel } from "./paths";

export type Source = { name: string; course: string; rel: string; full: string; size: number; kind: "pdf" | "md" | "txt" | "image" | "other"; added: string };

export const UNSORTED = "Unsorted";
const OK = /\.(pdf|md|markdown|txt|png|jpe?g|webp|gif)$/i;

function kindOf(name: string): Source["kind"] {
  if (/\.pdf$/i.test(name)) return "pdf";
  if (/\.(md|markdown)$/i.test(name)) return "md";
  if (/\.txt$/i.test(name)) return "txt";
  if (/\.(png|jpe?g|webp|gif)$/i.test(name)) return "image";
  return "other";
}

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
      if (!st.isFile()) continue;
      out.push({ name: f, course: c, rel: toRel(full), full, size: st.size, kind: kindOf(f), added: st.mtime.toISOString() });
    }
  }
  return out.sort((a, b) => b.added.localeCompare(a.added));
}

export function safeName(name: string): string {
  return path.basename(name).replace(/[^\w .()\-&,']/g, "_").slice(0, 120) || "file";
}

export function saveSource(course: string, name: string, data: Buffer): Source {
  if (!OK.test(name)) throw new Error("Add a PDF, Markdown, text or image file.");
  const c = safeName(course || UNSORTED);
  const dir = safeVaultPath(`${SOURCES}/${c}`);
  fs.mkdirSync(dir, { recursive: true });
  let file = safeName(name);
  const ext = path.extname(file);
  const stem = file.slice(0, file.length - ext.length);
  for (let i = 2; fs.existsSync(path.join(dir, file)); i++) file = `${stem} (${i})${ext}`;
  fs.writeFileSync(path.join(dir, file), data);
  return listSources(c).find((s) => s.name === file)!;
}

export function moveSource(rel: string, course: string) {
  const from = safeVaultPath(rel);
  if (!from.startsWith(safeVaultPath(SOURCES))) throw new Error("Not a source file");
  const dir = safeVaultPath(`${SOURCES}/${safeName(course)}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.renameSync(from, path.join(dir, path.basename(from)));
}

export function deleteSource(rel: string) {
  const full = safeVaultPath(rel);
  if (!full.startsWith(safeVaultPath(SOURCES))) throw new Error("Not a source file");
  fs.rmSync(full);
}
