import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";

/* Imports a small fixture vault (same shape as an Obsidian study vault) into a temp data folder. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gu-test-"));
process.env.DATA_DIR = tmp;
const VAULT = path.resolve(__dirname, "fixtures/vault");

let mod: {
  importer: typeof import("@/lib/server/importer");
  vault: typeof import("@/lib/server/vault");
  exporter: typeof import("@/lib/server/exporter");
  viva: typeof import("@/lib/server/viva");
  events: typeof import("@/lib/server/events");
  plan: typeof import("@/lib/server/plan");
};

beforeAll(async () => {
  mod = {
    importer: await import("@/lib/server/importer"),
    vault: await import("@/lib/server/vault"),
    exporter: await import("@/lib/server/exporter"),
    viva: await import("@/lib/server/viva"),
    events: await import("@/lib/server/events"),
    plan: await import("@/lib/server/plan"),
  };
});

describe("the vault", () => {
  it("imports the courses, skips Obsidian config, and credits finished lessons once", async () => {
    const r = await mod.importer.importFolder(VAULT);
    expect(r.files).toBe(5);
    expect(r.courses.sort()).toEqual(["Pottery", "Weaving"]);
    expect(r.credited).toBe(1);
    expect((await mod.importer.importFolder(VAULT)).credited).toBe(0);
    expect(r.sources).toBe(0);
    expect(fs.existsSync(path.join(tmp, "vault", ".obsidian"))).toBe(false);
  });

  it("reads modules, lessons, exercises and verdicts", () => {
    const c = mod.vault.getCourse("pottery")!;
    expect(c.modules.map((m) => m.title)).toEqual(["Clay and Fire", "The Wheel"]);
    expect(c.totalHours).toBe(40);
    const [l1, l2] = c.modules[0].lessons;
    expect(l1.id).toBe("pottery/i/1");
    expect(l1.completed).toBe(true);
    expect(l1.verdict).toBe("Pass with Distinction");
    expect(l1.exerciseCount).toBe(1);
    expect(l2.hours).toBe(3);
    expect(c.modules[0].lessons.length).toBe(2);
  });

  it("plans the course with progress first, from today", () => {
    const p = mod.plan.currentPlan("2026-12-07");
    expect(p.sessions[0].courseSlug).toBe("pottery");
    expect(p.sessions[0].lessonId).toBe("pottery/i/2");
    expect(p.sessions[0].date).toBe("2026-12-07");
  });

  it("writes a Viva Voce note the parser reads back", () => {
    const md = mod.viva.vivaMarkdown({
      lessonId: "pottery/i/1", evidence: "I built a clay wall.", attachments: [], opening: "Sit.", precision: "Good mix.", deviation: "Skipped drying.",
      blindSpot: { title: "Curing", body: "Review drying times." },
      questions: [{ title: "Load", text: "Why does it crack?", kind: "stress", turns: [{ ask: "Why does it crack?", answer: "Shrinkage.", feedback: "Right.", mood: "satisfied" }], followUp: null }],
      current: 1, timing: { ask: "How long?", answer: "3 hours", note: "Fair." }, verdict: "Pass", summary: "Sound.", closing: "Go.", xp: 120, bonus: false, history: [],
    });
    expect(mod.vault.parseVerdict(md)).toBe("Pass");
    expect(md).toContain("Why does it crack?");
    expect(md).toContain("Curing");
  });

  it("exports a zip that holds the courses", async () => {
    const buf = await mod.exporter.exportZip();
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files);
    expect(names.some((n) => n.startsWith("University/03_Courses/Pottery/"))).toBe(true);
  });

  it("refuses paths outside the vault", async () => {
    const { safeVaultPath } = await import("@/lib/server/paths");
    expect(() => safeVaultPath("../../etc/passwd")).toThrow();
  });

  it("files a library of sources in the Archive, one drawer per folder", async () => {
    const r = await mod.importer.importFolder(path.resolve(__dirname, "fixtures/library"));
    expect(r.sources).toBe(3);
    expect(r.drawers).toEqual(["Byzantium", "Unsorted"]);
    const { listSources } = await import("@/lib/server/sources");
    const names = listSources().map((s) => `${s.course}/${s.name}`).sort();
    expect(names).toEqual(["Byzantium/Maps - Empire.pdf", "Byzantium/Notes.md", "Unsorted/README.md"]);
    expect(r.courses.sort()).toEqual(["Pottery", "Weaving"]); // a library import leaves the courses alone
  });
});
