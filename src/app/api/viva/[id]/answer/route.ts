import { answerViva, getViva, publicState } from "@/lib/server/viva";
import { profile } from "@/lib/server/events";
import { getSettings } from "@/lib/server/settings";
import { fail, ndjson } from "@/lib/server/http";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!getViva(id)) return fail("This Viva Voce has expired. Start it again.", 404);
  const { answer } = (await req.json().catch(() => ({}))) as { answer?: string };
  const text = String(answer || "").slice(0, 20000);
  if (!text.trim()) return fail("Type an answer first.");
  return ndjson(async () => {
    const before = profile(getSettings().studyDays);
    const row = await answerViva(id, text);
    const after = profile(getSettings().studyDays);
    const newSeals = [...after.seals].filter((s) => !before.seals.has(s));
    const newRank = after.rank.index > before.rank.index ? after.rank.rank : null;
    return { viva: publicState(row), newSeals, newRank, streak: after.streak.days };
  });
}
