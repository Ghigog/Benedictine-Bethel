import { NextResponse } from "next/server";
import { record, hasEvent, XP } from "@/lib/server/events";
import { getLesson } from "@/lib/server/vault";
import { writeExercise } from "@/lib/server/generate";
import { fail, ndjson } from "@/lib/server/http";

/* POST /api/lessons/<course>/<module>/<n>          { step: "read" | "exercise" }  marks progress
   POST /api/lessons/<course>/<module>/<n>/exercise { focus }                      writes a new exercise (stream) */

export async function POST(req: Request, { params }: { params: Promise<{ id: string[] }> }) {
  const parts = (await params).id;
  const action = parts[parts.length - 1] === "exercise" ? "write" : "progress";
  const id = (action === "write" ? parts.slice(0, -1) : parts).join("/");
  const found = getLesson(id);
  if (!found) return fail("Lesson not found.", 404);
  const body = (await req.json().catch(() => ({}))) as { step?: string; focus?: string };

  if (action === "write") {
    return ndjson(async (send) => {
      let n = 0;
      const md = await writeExercise(id, String(body.focus || "").slice(0, 500), (t) => {
        n += t.length;
        send({ type: "text", text: t, chars: n });
      });
      return { markdown: md };
    });
  }

  const step = body.step === "exercise" ? "exercise" : body.step === "read" ? "read" : null;
  if (!step) return fail("Unknown step.");
  const { lesson, course } = found;
  // the exercise can be repeated after a Re-examine; reading is credited once
  if (step === "read" && hasEvent("read", lesson.id)) return NextResponse.json({ xp: 0, bonus: false, already: true });
  const r = record(step, { course: course.name, lesson: lesson.id, xp: step === "read" ? XP.read : XP.exercise });
  return NextResponse.json(r);
}
