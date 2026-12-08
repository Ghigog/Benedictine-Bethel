import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* Runs the whole unlock (PROTOCOLUS plan, each lesson, Exercise I each) against a fake `claude` CLI. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-unlock-"));
process.env.DATA_DIR = tmp;
const log = path.join(tmp, "calls.log");

const FAKE = `#!/usr/bin/env node
const fs = require("fs");
const a = process.argv.slice(2);
if (a[0] === "--version") { console.log("9 (Claude Code)"); process.exit(0); }
if (a[0] === "auth") { console.log(JSON.stringify({ loggedIn: true })); process.exit(0); }
let input = ""; process.stdin.on("data", (d) => (input += d)); process.stdin.on("end", () => {
  const sys = a[a.indexOf("--system-prompt") + 1];
  fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ sys: sys.slice(0, 80), input: input.slice(-200) }) + "\\n");
  const out = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
  let text, structured;
  if (a.includes("--json-schema")) { structured = { lessons: [ { title: "Hear the Fifth", hours: 2, tags: ["ear"], focus: "f" }, { title: "Map the Circle", hours: 3, tags: ["keys"], focus: "g" } ] }; text = JSON.stringify(structured); }
  else if (/Exercise I for this lesson/.test(input)) text = "# Exercise I - Drill\\n\\n## Briefing\\n\\n> [!question] Why?\\n> Think.";
  else text = "## Scholar's Library\\n\\n- **Book** by Someone\\n\\n---\\n\\n# Lesson\\n\\n### 1. The Theoretical Anchor\\n$3:2$";
  out({ type: "result", subtype: "success", is_error: false, result: text, ...(structured ? { structured_output: structured } : {}) });
});
`;

beforeAll(() => {
  const bin = path.join(tmp, "claude");
  fs.writeFileSync(bin, FAKE, { mode: 0o755 });
  process.env.CLAUDE_BIN = bin;
  fs.cpSync(path.resolve(__dirname, "fixtures/vault"), path.join(tmp, "vault"), { recursive: true });
});

describe("unlocking a module", () => {
  it("plans, writes each lesson in full, then Exercise I for each, all from the original prompts", async () => {
    const { saveSettings } = await import("@/lib/server/settings");
    saveSettings({ provider: "cli" });
    const { unlockModule } = await import("@/lib/server/generate");
    const { getCourse } = await import("@/lib/server/vault");
    const stages: string[] = [];
    const files = await unlockModule("weaving", 1, (e) => e.type === "stage" && stages.push(e.label));
    expect(files).toHaveLength(2);
    expect(stages).toEqual(["Laying out the lessons", "Writing Lesson 1: Hear the Fifth", "Writing Lesson 2: Map the Circle", "Writing Exercise I for Lesson 1", "Writing Exercise I for Lesson 2"]);
    const lessons = getCourse("weaving")!.modules[0].lessons;
    expect(lessons.map((l) => l.exerciseCount)).toEqual([1, 1]);
    const calls = fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(calls).toHaveLength(5);
    expect(calls[0].sys).toContain("Lead Laboratory Instructor");
    expect(calls[3].sys).toContain("Senior Research Fellow");
  });

  it("rewrites a module, keeping the old lessons aside", async () => {
    const { unlockModule } = await import("@/lib/server/generate");
    await unlockModule("weaving", 1, () => {}, true);
    const dir = fs.readdirSync(path.join(tmp, "vault/03_Courses/Weaving"));
    expect(dir.some((d) => /^Module I \(replaced /.test(d))).toBe(true);
    expect(dir).toContain("Module I");
  });
});
