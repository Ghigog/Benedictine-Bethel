import { NextResponse } from "next/server";
import path from "node:path";
import { getLesson } from "@/lib/server/vault";
import { boardPath, emptyBoard, readBoard, writeBoard } from "@/lib/server/board";
import { fail } from "@/lib/server/http";

/* GET /api/board/<course>/<module>/<n>             the lesson's board (an empty scene if none yet)
   GET /api/board/<course>/<module>/<n>?download=1  the same, as a .excalidraw file to keep
   PUT /api/board/<course>/<module>/<n>             save the whole scene */

async function find(params: Promise<{ id: string[] }>) {
  const found = getLesson((await params).id.map(decodeURIComponent).join("/"));
  return found && found.lesson.board ? found.lesson : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string[] }> }) {
  const lesson = await find(params);
  if (!lesson) return fail("This lesson has no board.", 404);
  const headers: Record<string, string> = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (new URL(req.url).searchParams.get("download")) headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(boardPath(lesson)))}`;
  return new Response(readBoard(lesson) ?? emptyBoard(), { headers });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string[] }> }) {
  const lesson = await find(params);
  if (!lesson) return fail("This lesson has no board.", 404);
  try {
    writeBoard(lesson, await req.text());
  } catch (e) {
    return fail((e as Error).message);
  }
  return NextResponse.json({ ok: true });
}
