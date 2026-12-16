import { NextResponse } from "next/server";
import { clearJob, getJob, startJob } from "@/lib/server/jobs";
import { UPDATE_ALL, updateAll } from "@/lib/server/update";

/* The one-off update of every course's unpassed lessons to the current lesson rules. Started from the server
   itself by deploy/update-courses.sh, behind the same sign-in as everything else. Answers with counts only. */

function summary() {
  const j = getJob(UPDATE_ALL);
  if (!j) return { status: "none" };
  return { status: j.status, step: j.stage.step, steps: j.stage.steps, chars: j.chars, result: j.result ?? null, error: j.error ? "failed" : null, nokey: !!j.nokey };
}

export async function POST() {
  if (getJob(UPDATE_ALL)?.status !== "running") {
    clearJob(UPDATE_ALL);
    startJob(UPDATE_ALL, (send) => updateAll((e) => send(e)));
  }
  return NextResponse.json(summary());
}

export async function GET() {
  return NextResponse.json(summary());
}
