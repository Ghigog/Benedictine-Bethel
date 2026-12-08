import fs from "node:fs";
import path from "node:path";

/**
 * The teaching prompts are the vault's originals, word for word (prompts/original, copied from
 * 02_Prompts, 01_Templates and 04_Documentation). The only addition is a short adapter that explains
 * how the app handles files instead of the AI. Nothing in the originals is trimmed or rewritten.
 */

const DIR = path.join(process.cwd(), "prompts");
const read = (...p: string[]) => fs.readFileSync(path.join(DIR, ...p), "utf8").trim();

export type Phase = "architectus" | "protocolus" | "exercitium" | "viva";

const ORIGINAL: Record<Phase, { prompt: string; template: string }> = {
  architectus: { prompt: "1. ARCHITECTUS.md", template: "Grand Syllabus Template.md" },
  protocolus: { prompt: "2. PROTOCOLUS.md", template: "Lesson Template.md" },
  exercitium: { prompt: "3. EXERCITIUM.md", template: "Excercise Template.md" },
  viva: { prompt: "4. VIVA VOCE.md", template: "Viva Voce Template.md" },
};

const APP_NOTE = `## How this runs inside the app

The prompt above was written for an AI working directly inside the student's Obsidian vault. Here, the Benedictine
Bethel app does the file handling: it finds the course, reads the files you need and gives them to you, applies the
template's frontmatter, and saves what you write in the right place. So ignore only the instructions about finding
folders, creating, appending to or editing files, and using tools. Everything else in the prompt applies in full: the
structure, every section, the callouts, the LaTeX, the tone and the constraints. The template, the Obsidian Structure
Reference Guide and the method document are included below because the original prompt refers to them.`;

export function systemPrompt(phase: Phase): string {
  const o = ORIGINAL[phase];
  return [
    read("original", o.prompt),
    APP_NOTE,
    `<method_document name="Process for Experiential Pedagogy">\n${read("original", "Process for Experiential Pedagogy.md")}\n</method_document>`,
    `<template name="${o.template.replace(/\.md$/, "")}">\n${read("original", o.template)}\n</template>`,
    `<reference name="Obsidian Structure Reference Guide">\n${read("original", "Obsidian Structure Reference Guide.md")}\n</reference>`,
    `## Output for the app\n\n${read("adapters", `${phase}.md`)}`,
  ].join("\n\n");
}

/** A finished lesson from the vault (Civilization, Module I, Lesson 1, with its Exercise I): the house standard. */
export function exampleLessonFile(): string {
  return read("examples", "lesson.md");
}

export function exampleVivaFile(): string {
  return read("examples", "viva.md");
}
