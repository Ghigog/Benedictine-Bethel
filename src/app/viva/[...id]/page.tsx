import { claudeReady } from "@/lib/server/claude";
import { notFound } from "next/navigation";
import { VivaHall } from "@/components/VivaHall";
import { getLesson, readFile } from "@/lib/server/vault";
import { openVivaFor, publicState } from "@/lib/server/viva";
import { parseDoc } from "@/lib/server/frontmatter";
import { renderMarkdown } from "@/lib/markdown";
import { assetUrlFor } from "@/lib/server/assets";
import { lessonStage } from "@/lib/server/plan";
import { allEvents } from "@/lib/server/events";

export const dynamic = "force-dynamic";

export default async function VivaPage({ params }: { params: Promise<{ id: string[] }> }) {
  const id = (await params).id.map(decodeURIComponent).join("/");
  const found = getLesson(id);
  if (!found) notFound();
  const { lesson, course, module } = found;
  const open = openVivaFor(id);
  const past = lesson.vivaPath ? renderMarkdown(parseDoc(readFile(lesson.vivaPath)).body, { assetUrl: assetUrlFor }) : null;
  return (
    <VivaHall
      lesson={{ id: lesson.id, title: lesson.title, number: lesson.number, numeral: module.numeral, course: course.name, hours: lesson.hours, verdict: lesson.verdict }}
      stage={lessonStage(lesson, allEvents())}
      open={open ? (publicState(open) as unknown as VivaView) : null}
      past={past}
      hasKey={claudeReady()}
    />
  );
}

type VivaView = import("@/components/VivaHall").VivaView;
