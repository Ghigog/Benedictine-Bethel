import fs from "node:fs";
import { streamMarkdown } from "./claude";
import { dossierNames } from "./dossier";
import { lessonEvents } from "./events";
import { parseDoc, setField } from "./frontmatter";
import { LOOKUP_NOTE, moduleContext, planBoard, writeExercise } from "./generate";
import { systemPrompt } from "./prompts";
import { reflectionsPath } from "./reflections";
import { writeSpec } from "./board";
import { safeVaultPath } from "./paths";
import { fileExists, getCourse, Lesson, Module, readFile, writeFile } from "./vault";
import { ymd } from "../dates";

/*
 * Bringing lessons written before the current rules (Point, Evidence, Explain; quotes beside their points and no
 * Scholar's Library; few formulas, in plain words; a Lab board) up to them. Asked for by the student, one module at a
 * time, and never run by itself.
 *
 * - Only lessons not yet passed are touched: a passed lesson stays as it was examined.
 * - The lesson keeps its number, title and file, so its Viva notes, Reflections, study events and Dossier stay attached.
 *   Its frontmatter (deadline, hours, tags) is kept; only `board: true` is added.
 * - Claude re-lays the same lesson; it does not write a new one.
 * - Exercises the student has started on are kept word for word. A lesson never opened gets a fresh Exercise I.
 * - Every new text is written first; only then is the module folder copied aside, as it was, and the lessons replaced.
 *   If Claude fails part way, nothing has changed.
 */

const EXERCISE = /^#\s+Exercise\s+[IVXLC]+\b/im;

/** A lesson that predates the current rules and has not been passed. */
export function needsUpdate(l: Lesson): boolean {
  if (l.board) return false;
  if (l.completed) return false;
  return l.verdict !== "Pass" && l.verdict !== "Pass with Distinction";
}

export function lessonsToUpdate(mod: Module): Lesson[] {
  return mod.lessons.filter(needsUpdate);
}

/** Never opened: no study event, no Viva note and no reflection. Its exercises can be written afresh. */
export function untouched(l: Lesson): boolean {
  return !lessonEvents(l.id).length && !l.vivaPath && !fileExists(reflectionsPath(l));
}

/** The lesson split into its teaching and the exercises that follow it (from the first "# Exercise" on, as written). */
export function splitLesson(body: string): { main: string; exercises: string } {
  const m = EXERCISE.exec(body);
  if (!m) return { main: body.trimEnd(), exercises: "" };
  return { main: body.slice(0, m.index).replace(/\n\s*-{3,}\s*$/, "").trimEnd(), exercises: body.slice(m.index).trimEnd() };
}

/** Where the module is kept as it was before the update: beside it, under a name the course map doesn't read. */
export function asideName(mod: Module, when = new Date()): string {
  return `Module ${mod.numeral} (before the new rules ${ymd(when)} ${String(when.getHours()).padStart(2, "0")}${String(when.getMinutes()).padStart(2, "0")})`;
}

export type UpdateEvent = { type: "stage"; label: string; step: number; steps: number } | { type: "progress"; chars: number };

export async function updateModule(slug: string, moduleNumber: number, onEvent: (e: UpdateEvent) => void = () => {}): Promise<{ updated: string[]; aside: string; noExercise: number[] }> {
  const course = getCourse(slug);
  if (!course) throw new Error("Course not found.");
  const mod = course.modules.find((m) => m.number === moduleNumber);
  if (!mod || !mod.dir) throw new Error("Module not found.");
  const todo = lessonsToUpdate(mod);
  if (!todo.length) throw new Error("Every lesson in this module is already up to date or passed.");

  const { context, remember, modName } = await moduleContext(course, mod);
  const kept = dossierNames(course);
  const mapText = mod.lessons.map((l) => `${l.number}. ${l.title} (${l.hours} h)`).join("\n");
  const last = mod.lessons[mod.lessons.length - 1];
  const needsExercise = (l: Lesson) => untouched(l) || !splitLesson(parseDoc(readFile(l.path)).body).exercises;
  const steps = todo.length * 2 + todo.filter(needsExercise).length;
  let chars = 0;
  const tick = (n: number) => onEvent({ type: "progress", chars: (chars += n) });

  // 1. write everything new in memory
  const out: { lesson: Lesson; text: string; spec: Awaited<ReturnType<typeof planBoard>>; fresh: boolean }[] = [];
  let step = 0;
  for (const l of todo) {
    const raw = readFile(l.path);
    const { body } = parseDoc(raw);
    const { main, exercises } = splitLesson(body);
    onEvent({ type: "stage", label: `Updating Lesson ${l.number}: ${l.title}`, step: step++, steps });
    const md = await streamMarkdown({
      system: systemPrompt("protocolus"),
      effort: "high",
      content: [
        ...context,
        { type: "text", text: `<lesson_map module="${modName}">\n${mapText}\n</lesson_map>` },
        { type: "text", text: `<existing_lesson>\n${main}\n</existing_lesson>` },
        {
          type: "text",
          text: `Pass 2, an update. Rewrite Lesson ${l.number} of ${mod.lessons.length}, "${l.title}", the lesson in <existing_lesson>, under the current rules.${l === mod.lessons[0] ? " It is the first lesson." : ""}${l === last ? " It is the last lesson." : ""}${remember}\n\n${LOOKUP_NOTE}`,
        },
      ],
      lookup: true,
      onText: (t) => tick(t.length),
    });
    const reply = md.replace(/^```(?:markdown)?\s*\n?|\n?```\s*$/g, "").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
    const newMain = splitLesson(reply).main; // in case Claude added an exercise after all
    if (newMain.length < Math.min(1500, main.length / 3)) throw new Error(`Claude's update of Lesson ${l.number} came back too short. Nothing was changed; try again.`);
    onEvent({ type: "stage", label: `Laying out the Lab board for Lesson ${l.number}`, step: step++, steps });
    const spec = await planBoard(newMain, kept, () => tick(1));
    const fresh = needsExercise(l);
    const head = setField(raw, "board", true).match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)![0];
    const text = `${head}\n${newMain}\n${fresh ? "" : `\n---\n\n${exercises}\n`}`;
    out.push({ lesson: l, text, spec, fresh });
  }

  // 2. keep the module as it was, then put the new lessons in place
  const aside = `${course.dir}/${asideName(mod)}`;
  fs.cpSync(safeVaultPath(mod.dir), safeVaultPath(aside), { recursive: true, errorOnExist: true, force: false });
  for (const o of out) {
    writeFile(o.lesson.path, o.text);
    if (o.spec) writeSpec(o.lesson.path, o.spec);
  }

  // 3. a lesson never opened (or with no exercise) gets its Exercise I, written for the board
  //    (the lessons are already in place, so a failure here leaves one without an exercise, which "write a new exercise" mends)
  const noExercise: number[] = [];
  for (const o of out.filter((x) => x.fresh)) {
    onEvent({ type: "stage", label: `Writing Exercise I for Lesson ${o.lesson.number}`, step: step++, steps });
    try {
      await writeExercise(o.lesson.id, "", (t) => tick(t.length));
    } catch {
      noExercise.push(o.lesson.number);
    }
  }
  return { updated: out.map((o) => o.lesson.title), aside, noExercise };
}

export const updateKey = (slug: string, module: number) => `update:${slug}:${module}`;

