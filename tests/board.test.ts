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

describe("the Lab board at the Viva Voce", () => {
  it("hands the Examiner the written work, the picture of the board and the photographs on it", async () => {
    const { labEvidence, writeBoard, writePicture, writeSpec, readSpec } = await import("@/lib/server/board");
    const lesson = { path: "03_Courses/Pottery/Module I/Lesson 2 - Fire.md" };
    expect(labEvidence(lesson)).toBeNull();
    writeSpec(lesson.path, { version: 1, sections: (await import("@/lib/board/spec")).normaliseSpec({ sections: [{ kind: "slots", title: "Three facts", items: ["Fact 1"] }, { kind: "photos", title: "The kiln", items: ["Kiln"] }] }).sections });
    expect(readSpec(lesson)!.sections).toHaveLength(2);
    const jpeg = "data:image/jpeg;base64,/9j/AAAA";
    writeBoard(lesson, JSON.stringify({ type: "excalidraw", version: 2, files: { f1: { mimeType: "image/jpeg", dataURL: jpeg } }, elements: [
      { id: "s1", type: "frame", x: 0, y: 0, width: 500, height: 500, customData: { bethel: { s: "s1", own: true } } },
      { id: "s1:slot:0", type: "rectangle", x: 0, y: 0, width: 200, height: 60, frameId: "s1", customData: { bethel: { s: "s1", k: "slot:0", own: true } } },
      { id: "t", type: "text", x: 0, y: 0, width: 9, height: 9, text: "Cone 6 is 1222 °C", containerId: "s1:slot:0", frameId: "s1" },
      { id: "s2:photo:0:0", type: "rectangle", x: 0, y: 600, width: 200, height: 100, frameId: "s2", customData: { bethel: { s: "s2", k: "photo:0:0", own: true } } },
      { id: "i", type: "image", x: 10, y: 610, width: 50, height: 50, frameId: "s2", fileId: "f1" },
      { id: "o", type: "text", x: 900, y: 900, width: 9, height: 9, text: "a note in the margin" },
    ] }));
    expect(() => writePicture(lesson, Buffer.from("not a png"))).toThrow(/not a PNG/);
    writePicture(lesson, Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG\r\n\x1a\n"), Buffer.alloc(8)]));
    const ev = labEvidence(lesson)!;
    expect(ev.text).toContain("Fact 1: Cone 6 is 1222 °C");
    expect(ev.text).toContain("Kiln: photograph attached");
    expect(ev.text).toContain("a note in the margin");
    expect(ev.images.map((i) => [i.name, i.type])).toEqual([["The whole board", "image/png"], ['Photograph in "The kiln"', "image/jpeg"]]);
  });
});
