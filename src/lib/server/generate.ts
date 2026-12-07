import { generateJSON, prompt, sourceBlocks, streamMarkdown } from "./claude";
import { parseDoc } from "./frontmatter";
import { splitExercises } from "../markdown";
import { toRoman } from "./roman";
import { listSources } from "./sources";
import { allLessons, Course, getCourse, getLesson, listCourses, readFile, slugify, writeFile } from "./vault";
import { COURSES } from "./paths";
import { record } from "./events";
import { XP } from "../game";

const SYSTEM = (name: string) => `${prompt(name)}\n\n${prompt("tutor")}`;

/** The best finished lesson in the vault, used as the model of house style. */
export function exampleLesson(): { main: string; exercise: string | null; viva: string | null } | null {
  const lessons = allLessons();
  const pick =
    lessons.find((l) => l.completed && l.exerciseCount > 0 && l.vivaPath) ||
    lessons.find((l) => l.exerciseCount > 0) ||
    lessons[0];
  if (!pick) return null;
  const { body } = parseDoc(readFile(pick.path));
  const { main, exercises } = splitExercises(body);
  return {
    main,
    exercise: exercises[0] ? `# ${exercises[0].title}\n\n${exercises[0].md}` : null,
    viva: pick.vivaPath ? readFile(pick.vivaPath) : null,
  };
}

function courseSources(course: string) {
  return sourceBlocks(listSources(course).map((s) => ({ name: s.name, full: s.full })));
}

/* ---------- ARCHITECTUS: draft a new course ---------- */

export const DEPTHS = {
  sampler: { label: "Sampler", modules: "3 to 4 modules", hint: "a taster, about 20 to 40 hours" },
  standard: { label: "Standard", modules: "8 to 10 modules", hint: "a full course, about 100 to 150 hours" },
  deep: { label: "Deep", modules: "10 to 12 modules", hint: "a deep programme, 150 hours or more" },
} as const;
export type Depth = keyof typeof DEPTHS;

export function cleanCourseName(subject: string): string {
  return subject.replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
}

export async function draftSyllabus(opts: { subject: string; depth: Depth; weeklyHours: number; sourceRels: string[]; onText: (t: string) => void }): Promise<Course> {
  const name = cleanCourseName(opts.subject);
  if (!name) throw new Error("Name a subject first.");
  if (listCourses().some((c) => c.slug === slugify(name))) throw new Error(`You already have a course called ${name}.`);
  const all = listSources();
  const picked = all.filter((s) => opts.sourceRels.includes(s.rel));
  const d = DEPTHS[opts.depth] || DEPTHS.standard;
  const text = await streamMarkdown({
    system: SYSTEM("architectus"),
    effort: "high",
    content: [
      ...sourceBlocks(picked.map((s) => ({ name: s.name, full: s.full }))),
      {
        type: "text",
        text:
          `Subject: ${name}\nDepth: ${d.label}, ${d.modules} (${d.hint}).\nThe student can study about ${opts.weeklyHours} hours a week.\n` +
          (picked.length ? `The student supplied ${picked.length} source file(s), attached above. Build the reading list and references around them first.\n` : "") +
          `Write the Grand Syllabus now.`,
      },
    ],
    onText: opts.onText,
  });
  const md = text.replace(/^```(?:markdown)?\s*\n?|\n?```\s*$/g, "").trim();
  const dir = `${COURSES}/${name}`;
  writeFile(`${dir}/${name} Grand Syllabus.md`, `---\naliases:\ntags:\n  - course\n---\n\n${md}\n`);
  // move the chosen sources into the new course's shelf
  const { moveSource } = await import("./sources");
  for (const s of picked) if (s.course !== name) moveSource(s.rel, name);
  record("created", { course: name, xp: XP.created });
  return getCourse(slugify(name))!;
}

/* ---------- PROTOCOLUS: unlock a module ---------- */

const LESSONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lessons"],
  properties: {
    lessons: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "hours", "tags", "body"],
        properties: {
          title: { type: "string" },
          hours: { type: "number" },
          tags: { type: "array", items: { type: "string" } },
          body: { type: "string" },
        },
      },
    },
  },
};

export async function unlockModule(slug: string, moduleNumber: number, onProgress?: (chars: number) => void): Promise<string[]> {
  const course = getCourse(slug);
  if (!course) throw new Error("Course not found.");
  const mod = course.modules.find((m) => m.number === moduleNumber);
  if (!mod) throw new Error("Module not found in the syllabus.");
  if (mod.lessons.length) throw new Error("This module already has lessons.");
  const syllabus = course.syllabusPath ? readFile(course.syllabusPath) : "";
  const ex = exampleLesson();
  const out = await generateJSON<{ lessons: { title: string; hours: number; tags: string[]; body: string }[] }>({
    system: SYSTEM("protocolus"),
    effort: "high",
    maxTokens: 64000,
    schema: LESSONS_SCHEMA,
    onProgress,
    content: [
      ...courseSources(course.name),
      { type: "text", text: `<grand_syllabus>\n${syllabus}\n</grand_syllabus>` },
      ...(ex ? [{ type: "text" as const, text: `<example_lesson note="house style to match, from another course">\n${ex.main}\n</example_lesson>` }] : []),
      { type: "text", text: `Break down Module ${mod.numeral}: ${mod.title}${mod.subtitle ? ` (${mod.subtitle})` : ""} into lessons now.` },
    ],
  });
  const dir = `${course.dir}/Module ${mod.numeral}`;
  const written: string[] = [];
  out.lessons.forEach((l, i) => {
    const title = l.title.replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/^Lesson\s+[IVXLC\d]+\s*[:.\-–]\s*/i, "").trim().slice(0, 90) || `Lesson ${i + 1}`;
    const tags = ["lesson", ...l.tags.map((t) => slugify(t)).filter(Boolean)].slice(0, 6);
    const fm = `---\naliases:\ntags:\n${tags.map((t) => `  - ${t}`).join("\n")}\nimage:\ntotal time (hrs): ${Math.max(0.5, Math.round(l.hours * 2) / 2)}\ndeadline:\ncompleted: false\n---\n\n`;
    const rel = `${dir}/Lesson ${i + 1} - ${title}.md`;
    writeFile(rel, fm + l.body.trim() + "\n");
    written.push(rel);
  });
  return written;
}

/* ---------- EXERCITIUM: write the next exercise ---------- */

export async function writeExercise(lessonId: string, focus: string, onText: (t: string) => void): Promise<string> {
  const found = getLesson(lessonId);
  if (!found) throw new Error("Lesson not found.");
  const { lesson, course } = found;
  const text = readFile(lesson.path);
  const numeral = toRoman(lesson.exerciseCount + 1);
  const ex = exampleLesson();
  const md = await streamMarkdown({
    system: SYSTEM("exercitium"),
    effort: "high",
    content: [
      ...courseSources(course.name),
      ...(ex?.exercise ? [{ type: "text" as const, text: `<example_exercise note="house style to match, from another lesson">\n${ex.exercise}\n</example_exercise>` }] : []),
      { type: "text", text: `<lesson course="${course.name}">\n${parseDoc(text).body}\n</lesson>` },
      { type: "text", text: `Write Exercise ${numeral} for this lesson now.${focus ? `\nThe student asks you to focus on: ${focus}` : ""}` },
    ],
    onText,
  });
  const clean = md.replace(/^```(?:markdown)?\s*\n?|\n?```\s*$/g, "").replace(/^\s*---\s*\n/, "").trim();
  // re-read in case the file changed while we were writing
  const current = readFile(lesson.path).trimEnd();
  writeFile(lesson.path, `${current}\n\n---\n\n${clean}\n`);
  return clean;
}

