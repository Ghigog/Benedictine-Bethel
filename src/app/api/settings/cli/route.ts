import { NextResponse } from "next/server";
import { cliStatus } from "@/lib/server/cli";

/** Fresh check that Claude Code is installed and signed in. */
export async function POST() {
  return NextResponse.json(cliStatus(true));
}
