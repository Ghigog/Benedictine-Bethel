import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { getDb } from "./db";

/* Books are the only sources: PDF and EPUB. Each gets a title and an author, read from the
   file's own metadata where it has some, else from its file name ("Author - Title" or
   "Title by Author"). Stored in SQLite so listing the Archive stays fast. */

export type BookMeta = { title: string; author: string | null };

export const BOOK = /\.(pdf|epub)$/i;

function table() {
  const db = getDb();
  db.exec(`CREATE TABLE IF NOT EXISTS book_meta (rel TEXT PRIMARY KEY, mtime INTEGER NOT NULL, title TEXT NOT NULL, author TEXT)`);
  return db;
}

const tidy = (s: string | null | undefined) =>
  (s || "")
    .replace(/\s+/g, " ")
    .replace(/^(microsoft word|untitled|unknown|title)\s*[-:]?\s*/i, "")
    .replace(/\.(docx?|pdf|epub|indd)$/i, "")
    .trim() || null;

/** Best guess from the file name: "Author - Title", "Title by Author", or just the title. */
export function metaFromName(file: string): BookMeta {
  const stem = path.basename(file).replace(/\.(pdf|epub)$/i, "").replace(/[_]+/g, " ").replace(/\s*[\[(][^\])]*[\])]\s*/g, " ").trim();
  const by = stem.match(/^(.+?)\s+by\s+(.+)$/i);
  if (by) return { title: by[1].trim(), author: by[2].trim() };
  const dash = stem.split(/\s+-\s+/);
  if (dash.length >= 2) {
    // "Author - Title" is the common library convention
    const [a, ...rest] = dash;
    return { title: rest.join(" - ").trim(), author: a.trim() };
  }
  return { title: stem, author: null };
}

async function epubMeta(buf: Buffer): Promise<Partial<BookMeta>> {
  const zip = await JSZip.loadAsync(buf);
  const container = await zip.file("META-INF/container.xml")?.async("string");
  const opfPath = container?.match(/full-path="([^"]+)"/)?.[1];
  const opf = opfPath ? await zip.file(opfPath)?.async("string") : null;
  if (!opf) return {};
  const pick = (tag: string) => {
    const m = opf.match(new RegExp(`<dc:${tag}[^>]*>([\\s\\S]*?)</dc:${tag}>`, "i"));
    return m ? decode(m[1]) : null;
  };
  return { title: tidy(pick("title")) || undefined, author: tidy(pick("creator")) };
}

async function pdfMeta(buf: Buffer): Promise<Partial<BookMeta>> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
  return { title: tidy(doc.getTitle()) || undefined, author: tidy(doc.getAuthor()) };
}

function decode(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

/** Read a book's title and author and remember them. */
export async function readBookMeta(rel: string, full: string): Promise<BookMeta> {
  const fromName = metaFromName(full);
  let found: Partial<BookMeta> = {};
  try {
    const buf = fs.readFileSync(full);
    found = /\.epub$/i.test(full) ? await epubMeta(buf) : await pdfMeta(buf);
  } catch {
    /* unreadable metadata: the file name will do */
  }
  const meta: BookMeta = { title: found.title || fromName.title, author: found.author || fromName.author };
  table()
    .prepare(`INSERT INTO book_meta (rel, mtime, title, author) VALUES (?, ?, ?, ?) ON CONFLICT(rel) DO UPDATE SET mtime = excluded.mtime, title = excluded.title, author = excluded.author`)
    .run(rel, Math.floor(fs.statSync(full).mtimeMs), meta.title, meta.author);
  return meta;
}

/** Stored metadata, or the file-name guess while it hasn't been read yet. */
export function storedBookMeta(rel: string, full: string): { meta: BookMeta; fresh: boolean } {
  const row = table().prepare(`SELECT mtime, title, author FROM book_meta WHERE rel = ?`).get(rel) as { mtime: number; title: string; author: string | null } | undefined;
  const mtime = Math.floor(fs.statSync(full).mtimeMs);
  if (row && row.mtime === mtime) return { meta: { title: row.title, author: row.author }, fresh: true };
  return { meta: metaFromName(full), fresh: false };
}

export function moveBookMeta(from: string, to: string) {
  table().prepare(`UPDATE book_meta SET rel = ? WHERE rel = ?`).run(to, from);
}

/** Plain text of an EPUB, chapter by chapter in reading order, for Claude. */
export async function epubText(full: string): Promise<string> {
  const zip = await JSZip.loadAsync(fs.readFileSync(full));
  const container = await zip.file("META-INF/container.xml")?.async("string");
  const opfPath = container?.match(/full-path="([^"]+)"/)?.[1];
  const opf = opfPath ? await zip.file(opfPath)?.async("string") : null;
  if (!opf || !opfPath) return "";
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const items = new Map<string, string>();
  for (const m of opf.matchAll(/<item\b[^>]*>/gi)) {
    const id = m[0].match(/\bid="([^"]+)"/)?.[1];
    const href = m[0].match(/\bhref="([^"]+)"/)?.[1];
    if (id && href) items.set(id, href);
  }
  const order = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/gi)].map((m) => items.get(m[1])).filter((h): h is string => !!h);
  const parts: string[] = [];
  for (const href of order) {
    const html = await zip.file(base + decodeURIComponent(href))?.async("string");
    if (!html) continue;
    const body = html.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
    const text = decode(body.replace(/<\/(p|div|h[1-6]|li|br)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n"))
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (text) parts.push(text);
  }
  return parts.join("\n\n");
}
