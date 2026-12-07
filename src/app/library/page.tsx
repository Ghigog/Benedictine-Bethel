import Link from "next/link";
import { Room, CourseCover, shade } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { listCourses, courseProgress } from "@/lib/server/vault";
import { orderedCourses } from "@/lib/server/plan";
import { currentPlan } from "@/lib/server/plan";
import { niceDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default function Library() {
  const courses = orderedCourses(listCourses());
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
              <div className="lbl">{courses.length} course{courses.length === 1 ? "" : "s"} · Wormsley keeps them dusted</div>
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
          <p className="lbl">Bring in your sources from Settings, then found your first course at the Drafting Table.</p>
          <div className="row2" style={{ marginTop: 10 }}>
            <Link className="btn" href="/new">Draft a course</Link>
            <Link className="btn alt" href="/settings#import">Bring in sources</Link>
          </div>
        </div>
      )}
      <div className="stack">
        {courses.map((c, i) => {
          const p = courseProgress(c);
          const unlocked = c.modules.filter((m) => m.lessons.length).length;
          const finish = plan.finish[`course:${c.slug}`];
          return (
            <Link key={c.slug} href={`/library/${c.slug}`} className="card-link enter" style={{ "--sd": `${0.05 * i}s` } as React.CSSProperties}>
              <div className="panel pad row" style={{ alignItems: "center" }}>
                <CourseCover color={c.color} icon={c.icon} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="title-l" style={{ fontSize: 18 }}>{c.name}</div>
                  <div className="lbl">
                    {c.modules.length} modules · {unlocked} unlocked{c.totalHours ? ` · ${c.totalHours} h` : ""}
                    {finish ? ` · unlocked lessons by ${niceDate(finish)}` : ""}
                  </div>
                  <div className="bar" style={{ marginTop: 8 }}>
                    <div className="fill" style={{ width: `${Math.max(2, p.pct)}%` }} />
                  </div>
                </div>
                <div className="pill blue">{p.done}/{p.total}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </Room>
  );
}
