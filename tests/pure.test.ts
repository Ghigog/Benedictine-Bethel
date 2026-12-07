import { describe, expect, it } from "vitest";
import { renderMarkdown, splitExercises } from "@/lib/markdown";
import { setField, parseDoc } from "@/lib/server/frontmatter";
import { buildPlan, PlanTask } from "@/lib/schedule";
import { levelFor, streak, xpForLevel } from "@/lib/game";
import { addDays, weekday } from "@/lib/dates";
import { parseSyllabus } from "@/lib/server/vault";

describe("markdown", () => {
  it("renders Obsidian callouts, folds, highlights and wikilinks", () => {
    const html = renderMarkdown("> [!tip]- Hidden\n> body text\n\nA ==bright== [[Some Note|alias]] and ![[pic.png]]", { assetUrl: (n) => `/f/${n}` });
    expect(html).toContain("<details");
    expect(html).toContain("callout-tip");
    expect(html).toContain("<mark>bright</mark>");
    expect(html).toContain('class="wikilink">alias');
    expect(html).toContain('src="/f/pic.png"');
  });
  it("strips scripts and event handlers", () => {
    const html = renderMarkdown('<script>alert(1)</script><img src="x" onerror="alert(1)">');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
  });
  it("leaves math and code alone", () => {
    const html = renderMarkdown("`==not==` and $a==b$");
    expect(html).not.toContain("<mark>");
    expect(html).toContain("katex");
  });
  it("splits exercises off the lesson", () => {
    const { main, exercises } = splitExercises("# Lesson\nbody\n\n---\n\n# Exercise I - Clay\ndo it\n\n---\n\n# Exercise II - Fire\nburn");
    expect(main.trim()).toBe("# Lesson\nbody");
    expect(exercises.map((e) => e.title)).toEqual(["Exercise I - Clay", "Exercise II - Fire"]);
    expect(exercises[0].md).toBe("do it");
  });
});

describe("frontmatter", () => {
  const doc = "---\naliases:\ntags:\n  - lesson\n  - history\ndeadline: 2026-01-01\ncompleted: false\n---\n\n# Body\n";
  it("edits one key in place and keeps everything else", () => {
    const out = setField(doc, "completed", true);
    expect(out).toContain("completed: true");
    expect(out).toContain("  - history");
    expect(out.endsWith("# Body\n")).toBe(true);
  });
  it("replaces a list value cleanly", () => {
    const out = setField(doc, "tags", "x");
    expect(parseDoc(out).data.tags).toBe("x");
    expect(out).not.toContain("  - lesson");
    expect(out).toContain("deadline: 2026-01-01");
  });
  it("adds a missing key", () => {
    expect(parseDoc(setField(doc, "image", "a.png")).data.image).toBe("a.png");
  });
});

describe("syllabus", () => {
  it("reads modules from callouts", () => {
    const text = `# Syllabus\n**Total Hours:** 120\n\n> [!info]- Module I: The Fire (Beginnings)\n> ### Anchor\n> Light a fire.\n> ### Challenge\n> Keep it going.\n\n> [!info]- Module II: Water\n> ### Anchor\n> Boil.\n`;
    const s = parseSyllabus(text);
    expect(s.modules.map((m) => [m.number, m.title, m.subtitle])).toEqual([
      [1, "The Fire", "Beginnings"],
      [2, "Water", ""],
    ]);
    expect(s.modules[0].anchor).toContain("Light a fire");
    expect(s.totalHours).toBe(120);
  });
});

describe("schedule", () => {
  const t = (title: string, hours: number, kind: PlanTask["kind"] = "study", lessonId: string | null = title): PlanTask => ({ course: "C", courseSlug: "c", color: "#000", kind, lessonId, module: 1, title, hours });
  const today = "2026-12-07"; // a Monday
  it("only plans on study days and starts today", () => {
    const { sessions } = buildPlan({ today, studyDays: [1, 3, 6], weeklyHours: 3, queues: [[t("a", 2), t("a", 0.5, "viva", "a")]] });
    expect(sessions[0].date).toBe(today);
    for (const s of sessions) expect([1, 3, 6]).toContain(weekday(s.date));
  });
  it("never leaves tiny crumbs", () => {
    const { sessions } = buildPlan({ today, studyDays: [1, 3, 6], weeklyHours: 4, queues: [[t("a", 2.6), t("b", 1.1), t("c", 3)]] });
    for (const s of sessions) expect(s.minutes).toBeGreaterThanOrEqual(15);
  });
  it("puts the viva at least a day after the study", () => {
    const { sessions, finish } = buildPlan({ today, studyDays: [0, 1, 2, 3, 4, 5, 6], weeklyHours: 14, queues: [[t("a", 1), t("a", 0.5, "viva", "a")]] });
    const study = sessions.find((s) => s.kind === "study")!;
    const viva = sessions.find((s) => s.kind === "viva")!;
    expect(viva.date > study.date).toBe(true);
    expect(finish.a).toBe(viva.date);
    expect(finish["course:c"]).toBe(viva.date);
  });
  it("rotates between courses", () => {
    const q2 = [{ ...t("x", 0.5), course: "D", courseSlug: "d" }];
    const { sessions } = buildPlan({ today, studyDays: [1, 3, 6], weeklyHours: 1.5, queues: [[t("a", 0.5), t("b", 0.5)], q2] });
    expect(sessions.map((s) => s.courseSlug).slice(0, 2)).toEqual(["c", "d"]);
  });
});

describe("game", () => {
  it("levels up on the curve", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(xpForLevel(4)).level).toBe(4);
    expect(levelFor(xpForLevel(4) - 1).level).toBe(3);
  });
  it("counts a streak and forgives one missed day a week", () => {
    const today = "2026-12-10"; // Thursday
    const days = new Set([today, addDays(today, -1), addDays(today, -3)]); // missed Monday-ish gap of one day
    const s = streak(days, today);
    expect(s.days).toBe(3);
    expect(s.shieldsUsed).toBe(1);
  });
  it("doesn't break the streak before today's study", () => {
    const today = "2026-12-10";
    expect(streak(new Set([addDays(today, -1), addDays(today, -2)]), today).days).toBe(2);
  });
  it("breaks after two missed days in a row", () => {
    const today = "2026-12-10";
    expect(streak(new Set([addDays(today, -3)]), today).days).toBe(0);
  });
});
