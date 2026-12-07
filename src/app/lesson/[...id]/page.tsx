import { claudeReady } from "@/lib/server/claude";
import { notFound } from "next/navigation";
import { Room } from "@/components/Room";
import { Reader } from "@/components/Reader";
import { getLesson, readFile } from "@/lib/server/vault";
import { parseDoc } from "@/lib/server/frontmatter";
import { renderMarkdown, splitExercises } from "@/lib/markdown";
import { assetUrlFor } from "@/lib/server/assets";
import { lessonStage } from "@/lib/server/plan";
import { allEvents } from "@/lib/server/events";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ id: string[] }> }) {
  const id = (await params).id.map(decodeURIComponent).join("/");
  const found = getLesson(id);
  if (!found) notFound();
  const { lesson, course, module } = found;
  const { body } = parseDoc(readFile(lesson.path));
  const { main, exercises } = splitExercises(body);
  const r = (md: string) => renderMarkdown(md, { assetUrl: assetUrlFor });
  const stage = lessonStage(lesson, allEvents());
  const image = lesson.image ? assetUrlFor(lesson.image) : null;
  const idx = module.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = module.lessons[idx + 1] || null;

  return (
    <Room
      name="The Reading Room"
      doodles="reader"
      top={
        <>
          <div className="kicker">
            {course.name} · Module {module.numeral} · Lesson {lesson.number}
          </div>
          <div className="title-l" style={{ fontSize: 22 }}>{lesson.title}</div>
          <div className="lbl">{lesson.hours} hours · {module.title}</div>
          {image && <img className="reader-img" src={image} alt="" />}
          <div className="steps" aria-label="Lesson steps">
            {(["read", "exercise", "viva"] as const).map((s, i) => {
              const order = { read: 0, exercise: 1, viva: 2, done: 3 }[stage];
              return (
                <div key={s} className={`step ${order > i ? "done" : order === i ? "now" : ""}`}>
                  {order > i ? "✓ " : ""}
                  {s === "read" ? "Read" : s === "exercise" ? "Exercise" : "Viva Voce"}
                </div>
              );
            })}
          </div>
          {lesson.verdict && <div className="pill gold" style={{ alignSelf: "flex-start" }}>{lesson.verdict}</div>}
        </>
      }
    >
      <Reader
        lessonId={lesson.id}
        courseSlug={course.slug}
        stage={stage}
        main={r(main)}
        exercises={exercises.map((e) => ({ title: e.title, html: r(e.md) }))}
        hasKey={claudeReady()}
        nextLesson={nextLesson ? { id: nextLesson.id, title: nextLesson.title } : null}
        vivaDone={!!lesson.vivaPath}
      />
    </Room>
  );
}
