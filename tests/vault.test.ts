import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";

/* Copies a small fixture vault (the shape the app writes courses in) into a temp data folder. */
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
  it("lists the courses in the vault", () => {
    fs.cpSync(VAULT, path.join(tmp, "vault"), { recursive: true });
    expect(mod.vault.listCourses().map((c) => c.name)).toEqual(["Pottery", "Weaving"]);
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

  it("imports only books (PDF, EPUB) into the Library, with title and author, and never makes courses", async () => {
    const lib = fs.mkdtempSync(path.join(os.tmpdir(), "gu-lib-"));
    fs.mkdirSync(path.join(lib, "assets", "books"), { recursive: true });
    fs.mkdirSync(path.join(lib, "notes"), { recursive: true });
    // a PDF with metadata
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.setTitle("Guns, Germs, and Steel");
    pdf.setAuthor("Jared Diamond");
    fs.writeFileSync(path.join(lib, "assets", "books", "ggs.pdf"), await pdf.save());
    // a PDF without metadata: the file name gives title and author
    const bare = await PDFDocument.create();
    bare.addPage();
    fs.writeFileSync(path.join(lib, "assets", "Mary Beard - SPQR.pdf"), await bare.save({ updateFieldAppearances: false }));
    // an EPUB
    const zip = new JSZip();
    zip.file("mimetype", "application/epub+zip");
    zip.file("META-INF/container.xml", '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>');
    zip.file("OEBPS/content.opf", '<package><metadata><dc:title>The Histories</dc:title><dc:creator>Herodotus</dc:creator></metadata><manifest><item id="c1" href="c1.xhtml"/></manifest><spine><itemref idref="c1"/></spine></package>');
    zip.file("OEBPS/c1.xhtml", "<html><body><h1>Book I</h1><p>These are the researches of Herodotus.</p></body></html>");
    fs.writeFileSync(path.join(lib, "assets", "books", "histories.epub"), await zip.generateAsync({ type: "nodebuffer" }));
    // things to leave behind
    fs.writeFileSync(path.join(lib, "notes", "Article on GGS.md"), "# Notes");
    fs.writeFileSync(path.join(lib, "cover.png"), "png");

    const r = await mod.importer.importFolder(lib);
    expect(r.books).toBe(3);
    const { listSources } = await import("@/lib/server/sources");
    const books = listSources().map((s) => [s.course, s.title, s.author]).sort();
    expect(books).toEqual([
      ["Library", "Guns, Germs, and Steel", "Jared Diamond"],
      ["Library", "SPQR", "Mary Beard"],
      ["Library", "The Histories", "Herodotus"],
    ]);
    expect(mod.vault.listCourses().length).toBe(2);

    const { epubText } = await import("@/lib/server/books");
    expect(await epubText(path.join(tmp, "vault", "06_Sources", "Library", "histories.epub"))).toContain("researches of Herodotus");
  });

  it("guesses title and author from file names", async () => {
    const { metaFromName } = await import("@/lib/server/books");
    expect(metaFromName("Mary Beard - SPQR.pdf")).toEqual({ title: "SPQR", author: "Mary Beard" });
    expect(metaFromName("The Republic by Plato.epub")).toEqual({ title: "The Republic", author: "Plato" });
    expect(metaFromName("Meditations.pdf")).toEqual({ title: "Meditations", author: null });
  });
});
