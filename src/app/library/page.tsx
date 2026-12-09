import Link from "next/link";
import { Room, CourseCover, shade } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { listCourses, courseProgress } from "@/lib/server/vault";
import { courseStanding, currentPlan, OPEN_COURSE_LIMIT, orderedCourses } from "@/lib/server/plan";
import { LayDown } from "@/components/LayDown";
import { niceDate } from "@/lib/dates";
import { runningUnlocks } from "@/lib/server/jobs";
import { toRoman } from "@/lib/server/roman";

export const dynamic = "force-dynamic";

export default function Library() {
  const writing = runningUnlocks();
  const all = listCourses();
  const standing = courseStanding(all);
  const down = new Set(standing.laid.map((c) => c.slug));
  const done = new Set(standing.finished.map((c) => c.slug));
  // the shelf holds everything; open courses come first, in the plan's order
  const openOrdered = orderedCourses(all).filter((c) => !done.has(c.slug));
  const courses = [...openOrdered, ...standing.laid, ...standing.finished];
  const plan = currentPlan();
  return (
    <Room
      name="The Library"
      doodles="library"
      top={
        <>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div className="title-l">Your shelf</div>
              <div className="lbl">{standing.open.length} open{standing.laid.length ? ` · ${standing.laid.length} laid down` : ""}{standing.finished.length ? ` · ${standing.finished.length} finished` : ""} · Wormsley keeps them dusted</div>
            </div>
            <Mascot kind="worm" size={92} />
          </div>
          <div className="shelf" role="list">
            {courses.map((c) => {
              const p = courseProgress(c);
              return (
                <Link
                  key={c.slug}
                  href={`/library/${c.slug}`}
                  className="spine"
                  role="listitem"
                  title={c.name}
                  style={{ width: 34 + Math.min(18, (c.totalHours || 100) / 12), height: `${66 + Math.min(30, (c.totalHours || 100) / 7)}%`, background: `linear-gradient(90deg, ${shade(c.color, -20)}, ${c.color} 30%, ${shade(c.color, -12)})`, color: "#fff" }}
                >
                  {c.name}
                  {p.done > 0 && <span style={{ position: "absolute", bottom: 6, width: 8, height: 8, borderRadius: 4, background: "var(--gold)" }} />}
                </Link>
              );
            })}
            <Link href="/new" className="spine ghost" title="Draft a new course" style={{ width: 34, height: "64%" }}>
              New
            </Link>
          </div>
        </>
      }
    >
      {courses.length === 0 && (
        <div className="panel pad enter">
          <div className="title-l">The shelves are empty.</div>
          <p className="lbl">Name a subject at the Drafting Table and Compass draws up your first course.</p>
          <Link className="btn" href="/new" style={{ marginTop: 10 }}>Draft a course</Link>
        </div>
      )}
      {standing.open.length > OPEN_COURSE_LIMIT && (
        <div className="note enter">
          <b>{standing.open.length} courses are open.</b> The plan shares your hours between all of them. Stability asks for {OPEN_COURSE_LIMIT} at a time: you can lay one down and take it up again later, with nothing lost.
        </div>
      )}
      <div className="stack">
        {courses.map((c, i) => {
          const p = courseProgress(c);
          const unlocked = c.modules.filter((m) => m.lessons.length).length;
          const finish = plan.finish[`course:${c.slug}`];
          return (
            <Link key={c.slug} href={`/library/${c.slug}`} className={`card-link enter ${down.has(c.slug) ? "laid" : ""}`} style={{ "--sd": `${0.05 * i}s` } as React.CSSProperties}>
              <div className="panel pad row" style={{ alignItems: "center" }}>
                <CourseCover color={c.color} icon={c.icon} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="title-l" style={{ fontSize: 18 }}>{c.name}</div>
                  <div className="lbl">
                    {c.modules.length} modules · {unlocked} unlocked{c.totalHours ? ` · ${c.totalHours} h` : ""}
                    {finish ? ` · unlocked lessons by ${niceDate(finish)}` : ""}
                    {writing.filter((w) => w.slug === c.slug).map((w) => ` · Module ${toRoman(w.module)} being written`)}
                  </div>
                  <div className="bar" style={{ marginTop: 8 }}>
                    <div className="fill" style={{ width: `${Math.max(2, p.pct)}%` }} />
                  </div>
                </div>
                <div className={`pill ${done.has(c.slug) ? "gold" : "blue"}`}>{done.has(c.slug) ? "Finished" : down.has(c.slug) ? "Laid down" : `${p.done}/${p.total}`}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </Room>
  );
}
