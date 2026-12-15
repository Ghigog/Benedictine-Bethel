import { ymd } from "../dates";
import { lessonPages, splitExercises } from "../markdown";
import { record } from "./events";
import { parseDoc } from "./frontmatter";
import { citedBook, Course, fileExists, getCourse, Lesson, Module, readFile, Reference, setReference, writeFile } from "./vault";

/* Lectio. The Rule sets fixed hours for reading and has each monk read a book through (ch. 48).
   Here the reading is the References the syllabus already gives each module: the plan sets one
   session a week for them, you keep one sentence from what you read, and the Examiner asks about
   it at the module's Grand Challenge. No book has to be uploaded, and a source you cannot get
   hold of can be set aside. */

/** One book a lesson draws on. Older lessons list them in a `## Scholar's Library` at the top (title and author, then its
 *  utility in italics); newer ones have no such section and quote each book as evidence, in a `> [!quote] Author, *Title*` callout. */
export type LibraryBook = { book: string; utility: string };

/** The books a lesson's Scholar's Library names. The lesson file is read, never changed. */
export function scholarsLibrary(md: string): LibraryBook[] {
  const sec = md.match(/^##\s+Scholar[’']s Library\s*$([\s\S]*?)(?=^---\s*$|^#{1,2}\s)/m);
  if (!sec) return quotedBooks(md);
  const out: LibraryBook[] = [];
  for (const line of sec[1].split(/\r?\n/)) {
    const top = line.match(/^[-*]\s+(.+?)\s*$/);
    if (top) { out.push({ book: top[1], utility: "" }); continue; }
    const sub = line.match(/^\s+[-*]\s+(.+?)\s*$/);
    if (sub && out.length) out[out.length - 1].utility = [out[out.length - 1].utility, sub[1].replace(/^[*_](.*)[*_]$/, "$1")].filter(Boolean).join(" ");
  }
  return out;
}

/** The books a lesson quotes as evidence, once each, in the order it first quotes them. Only the lesson
 *  itself is read: exercises EXERCITIUM appends after it are left out. */
function quotedBooks(md: string): LibraryBook[] {
  const out: LibraryBook[] = [];
  const seen = new Set<string>();
  for (const line of splitExercises(md).main.split(/\r?\n/)) {
    // "Author, *Title*", also "Author, in *Edited Volume*" and "Author, *Title*, Book VIII"
    const m = line.match(/^>\s*\[!quote\][-+]?\s+(.+?),\s*(?:in\s+)?[*_]([^*_]+)[*_](?:[\s,;:.(].*)?$/i);
    if (!m) continue;
    const key = m[2].trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ book: `**${m[2].trim()}** by ${m[1].trim()}`, utility: "" });
  }
  return out;
}

/** Each lesson of a module with the books it draws on. */
export function moduleLibrary(mod: Module): { lesson: Lesson; books: LibraryBook[] }[] {
  return mod.lessons
    .map((lesson) => ({ lesson, books: fileExists(lesson.path) ? scholarsLibrary(parseDoc(readFile(lesson.path)).body) : [] }))
    .filter((x) => x.books.length);
}

export type ModuleBook = { title: string; author: string; key: string; lessons: Lesson[] };

/** One entry per book across a list of citations: the same book cited with different chapters, translators or
 *  notes is one book. The shortest title and the first author given are kept. */
export function uniqueBooks(texts: string[]): Omit<ModuleBook, "lessons">[] {
  const out = new Map<string, Omit<ModuleBook, "lessons">>();
  for (const t of texts) {
    const b = citedBook(t);
    const had = out.get(b.key);
    if (!had) out.set(b.key, b);
    else out.set(b.key, { key: b.key, title: b.title.length < had.title.length ? b.title : had.title, author: had.author || b.author });
  }
  return [...out.values()];
}

/** The books a module's lessons draw on, one entry per book, with the lessons that cite it. */
export function moduleBooks(mod: Module): ModuleBook[] {
  const out = new Map<string, ModuleBook>();
  for (const { lesson, books } of moduleLibrary(mod)) {
    for (const b of uniqueBooks(books.map((x) => x.book))) {
      const had = out.get(b.key);
      if (!had) out.set(b.key, { ...b, lessons: [lesson] });
      else {
        if (b.title.length < had.title.length) had.title = b.title;
        had.author ||= b.author;
        if (!had.lessons.includes(lesson)) had.lessons.push(lesson);
      }
    }
  }
  return [...out.values()];
}

/** The module's own introduction: the `# Module …` heading and Cartographer's Directive that PROTOCOLUS
 *  writes at the top of the first lesson. Shown with the module in the Library, not inside the lesson. */
export function moduleIntroduction(mod: Module): { title: string; md: string } | null {
  const first = mod.lessons[0];
  if (!first || !fileExists(first.path)) return null;
  return lessonPages(splitExercises(parseDoc(readFile(first.path)).body).main).module;
}

export const READING_PROMPT = "Keep one sentence from what you read.";

export type ReadingNote = { date: string; ref: string; sentence: string };

export function readingNotesPath(mod: Module): string | null {
  return mod.dir ? `${mod.dir}/Reading Notes.md` : null;
}

const LINE = /^- \*\*(\d{4}-\d{2}-\d{2})\*\* · (.+?): "(.*)"$/;

export function readingNotes(mod: Module): ReadingNote[] {
  const rel = readingNotesPath(mod);
  if (!rel || !fileExists(rel)) return [];
  const out: ReadingNote[] = [];
  for (const l of readFile(rel).split(/\r?\n/)) {
    const m = l.match(LINE);
    if (m) out.push({ date: m[1], ref: m[2], sentence: m[3] });
  }
  return out;
}

/** The module being worked: the first with lessons still open. Its References are the current reading. */
export function currentModule(c: Course): Module | null {
  return c.modules.find((m) => m.lessons.length > 0 && m.lessons.some((l) => !l.completed)) || null;
}

/** Mark one reference read (keeping a sentence if one was written), set it aside, or reopen it. */
export function markReference(slug: string, moduleNumber: number, index: number, state: Reference["state"], sentence = "", today = ymd(new Date())) {
  const course = getCourse(slug);
  const mod = course?.modules.find((m) => m.number === moduleNumber);
  const ref = mod?.references[index];
  if (!course || !mod || !ref) throw new Error("Reference not found.");
  setReference(course, moduleNumber, index, state);
  if (state !== "read") return;
  const kept = sentence.replace(/\s+/g, " ").replace(/"/g, "'").trim().slice(0, 600);
  const rel = readingNotesPath(mod);
  if (kept && rel) {
    const head = `# Reading Notes\n\n> [!quote] ${READING_PROMPT}\n> Module ${mod.numeral}: ${mod.title}\n`;
    const current = fileExists(rel) ? readFile(rel).trimEnd() : head;
    writeFile(rel, `${current}\n- **${today}** · ${ref.text.replace(/:\s*"/g, ', "')}: "${kept}"\n`);
  }
  if (ref.state !== "read") record("reading", { course: course.name, meta: { module: moduleNumber, ref: ref.text } });
}

/** What the Examiner is told about a module's reading at its Grand Challenge. Null if nothing was read. */
export function readingBlock(mod: Module): string | null {
  const read = mod.references.filter((r) => r.state === "read");
  if (!read.length) return null;
  const notes = readingNotes(mod);
  const lines = mod.references.map((r) => {
    const kept = notes.filter((n) => n.ref === r.text.replace(/:\s*"/g, ', "')).map((n) => `"${n.sentence}"`);
    return `- ${r.text} (${r.state === "read" ? "read" : r.state === "aside" ? "set aside: not available to the student" : "not yet read"})${kept.length ? `. Kept: ${kept.join(" ")}` : ""}`;
  });
  return `<module_reading note="The References the syllabus sets for this module, and one sentence the student kept from each reading.">\n${lines.join("\n")}\n</module_reading>`;
}
