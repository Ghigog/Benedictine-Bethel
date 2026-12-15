import { claudeReady } from "@/lib/server/claude";
import { notFound } from "next/navigation";
import { VivaHall } from "@/components/VivaHall";
import { getLesson, readFile } from "@/lib/server/vault";
import { openVivaFor, publicState } from "@/lib/server/viva";
import { labEvidence } from "@/lib/server/board";
import { parseDoc } from "@/lib/server/frontmatter";
import { renderMarkdown } from "@/lib/markdown";
import { assetUrlFor } from "@/lib/server/assets";
import { lessonStage } from "@/lib/server/plan";
import { allEvents } from "@/lib/server/events";
import { ymd } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function VivaPage({ params }: { params: Promise<{ id: string[] }> }) {
  const id = (await params).id.map(decodeURIComponent).join("/");
  const found = getLesson(id);
  if (!found) notFound();
  const { lesson, course, module } = found;
  const open = openVivaFor(id);
  const events = allEvents();
  const today = ymd(new Date());
  // the plan leaves a night between the exercise and its Viva; say so, and leave the choice to the student
  const workedToday = events.some((e) => e.lesson === lesson.id && e.type === "exercise" && e.ts.slice(0, 10) === today);
  const restNote = workedToday && !open ? "You finished the exercise today. The plan leaves a night before the Viva Voce so the work can settle. You may still go in now." : null;
  const past = lesson.vivaPath ? renderMarkdown(parseDoc(readFile(lesson.vivaPath)).body, { assetUrl: assetUrlFor }) : null;
  return (
    <VivaHall
      lesson={{ id: lesson.id, title: lesson.title, number: lesson.number, numeral: module.numeral, course: course.name, hours: lesson.hours, verdict: lesson.verdict }}
      stage={lessonStage(lesson, events)}
      restNote={restNote}
      open={open ? (publicState(open) as unknown as VivaView) : null}
      past={past}
      hasKey={claudeReady()}
      board={lesson.board ? (labEvidence(lesson) ? "work" : "blank") : null}
    />
  );
}

type VivaView = import("@/components/VivaHall").VivaView;
