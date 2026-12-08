import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-vimport-"));
process.env.DATA_DIR = tmp;
const SRC = fs.mkdtempSync(path.join(os.tmpdir(), "bb-vsrc-"));

beforeAll(() => {
  // a vault as it sits in the Obsidian repo: courses, prompts, templates, assets, Obsidian config
  fs.cpSync(path.resolve(__dirname, "fixtures/vault"), SRC, { recursive: true });
  fs.mkdirSync(path.join(SRC, "02_Prompts"), { recursive: true });
  fs.writeFileSync(path.join(SRC, "02_Prompts/1. ARCHITECTUS.md"), "prompt");
  fs.mkdirSync(path.join(SRC, "05_Assets"), { recursive: true });
  fs.writeFileSync(path.join(SRC, "05_Assets/cover.png"), "png");
});

describe("importing an Obsidian vault", () => {
  it("brings in courses, lessons, assets and progress, and leaves prompts behind", async () => {
    const { importFolder } = await import("@/lib/server/importer");
    const { listCourses } = await import("@/lib/server/vault");
    const { allEvents } = await import("@/lib/server/events");
    const r = await importFolder(SRC, "vault");
    expect(r.kind).toBe("vault");
    expect(r.courses).toEqual(["Pottery", "Weaving"]);
    expect(listCourses().map((c) => c.name)).toEqual(["Pottery", "Weaving"]);
    expect(fs.existsSync(path.join(tmp, "vault/05_Assets/cover.png"))).toBe(true);
    expect(fs.existsSync(path.join(tmp, "vault/02_Prompts"))).toBe(false);
    expect(fs.existsSync(path.join(tmp, "vault/.obsidian"))).toBe(false);
    const done = listCourses().flatMap((c) => c.modules.flatMap((m) => m.lessons)).filter((l) => l.completed).length;
    expect(r.credited).toBe(done);
    expect(allEvents().filter((e) => e.meta?.imported && e.type === "viva")).toHaveLength(done);
  });

  it("leaves courses already in the app alone, and credits nothing twice", async () => {
    const { importFolder } = await import("@/lib/server/importer");
    const { allEvents } = await import("@/lib/server/events");
    const before = allEvents().length;
    const r = await importFolder(SRC, "vault");
    expect(r.courses).toEqual([]);
    expect(r.skipped).toEqual(["Pottery", "Weaving"]);
    expect(allEvents().length).toBe(before);
  });

  it("says so when there are no courses", async () => {
    const { importFolder } = await import("@/lib/server/importer");
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), "bb-empty-"));
    await expect(importFolder(empty, "vault")).rejects.toThrow(/No courses there/);
  });
});
