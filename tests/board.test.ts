import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-board-"));
process.env.DATA_DIR = tmp;
const CLAY = "03_Courses/Pottery/Module I/Lesson 1 - Clay.md";

beforeAll(() => {
  fs.cpSync(path.resolve(__dirname, "fixtures/vault"), path.join(tmp, "vault"), { recursive: true });
});

describe("the Lab board", () => {
  it("is offered only on lessons marked for it, so older lessons are left as they are", async () => {
    const { getLesson } = await import("@/lib/server/vault");
    expect(getLesson("pottery/i/1")!.lesson.board).toBe(false);
    const full = path.join(tmp, "vault", CLAY);
    fs.writeFileSync(full, fs.readFileSync(full, "utf8").replace(/^---\n/, "---\nboard: true\n"));
    expect(getLesson("pottery/i/1")!.lesson.board).toBe(true);
    expect(getLesson("pottery/i/2")!.lesson.board).toBe(false);
  });

  it("is kept in the vault beside its lesson and read back whole", async () => {
    const { boardPath, readBoard, writeBoard } = await import("@/lib/server/board");
    const lesson = { path: CLAY };
    expect(boardPath(lesson)).toBe("03_Courses/Pottery/Module I/Lesson 1 - Clay.excalidraw");
    expect(readBoard(lesson)).toBeNull();
    const scene = JSON.stringify({ type: "excalidraw", version: 2, elements: [{ id: "a", type: "rectangle" }], appState: {}, files: {} });
    writeBoard(lesson, scene);
    expect(readBoard(lesson)).toBe(scene);
    expect(fs.readdirSync(path.join(tmp, "vault/03_Courses/Pottery/Module I")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    // the board is not mistaken for a lesson
    const { getCourse } = await import("@/lib/server/vault");
    expect(getCourse("pottery")!.modules[0].lessons.map((l) => l.number)).toEqual([1, 2]);
  });

  it("refuses anything that is not a board, and keeps the one it has", async () => {
    const { readBoard, writeBoard } = await import("@/lib/server/board");
    const lesson = { path: CLAY };
    const before = readBoard(lesson);
    expect(() => writeBoard(lesson, "not json")).toThrow(/not a board/);
    expect(() => writeBoard(lesson, JSON.stringify({ type: "other", elements: [] }))).toThrow(/not a board/);
    expect(() => writeBoard(lesson, JSON.stringify({ type: "excalidraw" }))).toThrow(/not a board/);
    expect(readBoard(lesson)).toBe(before);
  });

  it("goes out with the vault export", async () => {
    const { exportZip } = await import("@/lib/server/exporter");
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(await exportZip());
    expect(Object.keys(zip.files)).toContain("University/03_Courses/Pottery/Module I/Lesson 1 - Clay.excalidraw");
  });
});
