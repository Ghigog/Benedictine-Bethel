import { notFound } from "next/navigation";
import { getLesson } from "@/lib/server/vault";
import { Board } from "@/components/Board";

export const dynamic = "force-dynamic";

export default async function BoardPage({ params }: { params: Promise<{ id: string[] }> }) {
  const id = (await params).id.map(decodeURIComponent).join("/");
  const found = getLesson(id);
  if (!found || !found.lesson.board) notFound();
  const { lesson, course, module } = found;
  return <Board lessonId={lesson.id} title={lesson.title} kicker={`${course.name} · Module ${module.numeral} · Lesson ${lesson.number}`} fileName={`Lesson ${lesson.number} - ${lesson.title}`} />;
}
