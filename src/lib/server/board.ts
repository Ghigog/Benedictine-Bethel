import fs from "node:fs";
import path from "node:path";
import { safeVaultPath } from "./paths";
import type { Lesson } from "./vault";

/* A lesson's Lab board: one Excalidraw scene, kept in the vault beside the lesson file as
   "Lesson N - Title.excalidraw". It exports with the vault and opens in Excalidraw anywhere. */

export const BOARD_MAX_BYTES = 25 * 1024 * 1024; // pasted images live inside the file

export function boardPath(lesson: Pick<Lesson, "path">): string {
  return lesson.path.replace(/\.md$/i, "") + ".excalidraw";
}

export function emptyBoard(): string {
  return JSON.stringify({ type: "excalidraw", version: 2, source: "bethel", elements: [], appState: {}, files: {} });
}

/** The saved scene as JSON text, or null when nothing has been drawn yet. */
export function readBoard(lesson: Pick<Lesson, "path">): string | null {
  const full = safeVaultPath(boardPath(lesson));
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : null;
}

/** Check that the text is an Excalidraw scene and save it whole. Throws with a message fit to show. */
export function writeBoard(lesson: Pick<Lesson, "path">, text: string) {
  if (Buffer.byteLength(text, "utf8") > BOARD_MAX_BYTES) throw new Error("This board is too large to save (over 25 MB). Remove or shrink some images.");
  let scene: { type?: unknown; elements?: unknown; files?: unknown };
  try {
    scene = JSON.parse(text);
  } catch {
    throw new Error("That is not a board file.");
  }
  if (!scene || typeof scene !== "object" || scene.type !== "excalidraw" || !Array.isArray(scene.elements)) throw new Error("That is not a board file.");
  const full = safeVaultPath(boardPath(lesson));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  // write beside, then swap: a save cut short never leaves half a board
  const tmp = `${full}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text, "utf8");
  fs.renameSync(tmp, full);
}
