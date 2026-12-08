import { NextResponse } from "next/server";
import { connectProps } from "@/lib/server/connect";
import { startLogin } from "@/lib/server/cli";

export const dynamic = "force-dynamic";

/** Fresh Claude status for the setup panel. */
export async function GET() {
  return NextResponse.json(connectProps(true));
}

/** Start Claude Code's sign-in (opens the browser on the computer running the app). */
export async function POST() {
  startLogin();
  return NextResponse.json({ ok: true });
}
