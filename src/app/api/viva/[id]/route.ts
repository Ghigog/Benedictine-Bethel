import { NextResponse } from "next/server";
import { abandonViva } from "@/lib/server/viva";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  abandonViva((await params).id);
  return NextResponse.json({ ok: true });
}
