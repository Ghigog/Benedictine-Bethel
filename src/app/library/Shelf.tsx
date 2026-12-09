import Link from "next/link";
import { shade } from "@/components/Room";
import { COURSE_ICONS } from "@/components/mascot-art";
import { Mascot } from "@/components/Mascot";
import { listCourses, courseProgress } from "@/lib/server/vault";
import { courseStanding, OPEN_COURSE_LIMIT, orderedCourses } from "@/lib/server/plan";
import { runningUnlocks } from "@/lib/server/jobs";

/** The shelf: every course as a book lying flat, spine out, with its symbol,
    its name and how far through it you are. The open book sticks out. */
export function shelfCourses() {
  const all = listCourses();
  const standing = courseStanding(all);
  const done = new Set(standing.finished.map((c) => c.slug));
  // open courses first, in the plan's order, then laid down, then finished
  const openOrdered = orderedCourses(all).filter((c) => !done.has(c.slug));
  return { courses: [...openOrdered, ...standing.laid, ...standing.finished], standing };
}

export function Shelf({ current }: { current?: string }) {
  const { courses, standing } = shelfCourses();
  const down = new Set(standing.laid.map((c) => c.slug));
  const done = new Set(standing.finished.map((c) => c.slug));
  const writing = new Set(runningUnlocks().map((w) => w.slug));
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <div className="title-l">Your shelf</div>
          <div className="lbl">{standing.open.length} open{standing.laid.length ? ` · ${standing.laid.length} laid down` : ""}{standing.finished.length ? ` · ${standing.finished.length} finished` : ""} · Wormsley keeps them dusted</div>
        </div>
        <Mascot kind="worm" size={84} />
      </div>
      <nav className="pile" aria-label="Courses">
        {courses.map((c, i) => {
          const p = courseProgress(c);
          const pick = c.slug === current;
          const hours = c.totalHours || 100;
          // books differ a little in thickness and length, like a real pile
          const thick = 50 + Math.min(16, hours / 14);
          const inset = [0, 10, 4, 14, 6, 12][i % 6];
          const state = writing.has(c.slug) ? "Writing…" : done.has(c.slug) ? "Finished" : down.has(c.slug) ? "Laid down" : `${p.done}/${p.total}`;
          return (
            <Link
              key={c.slug}
              href={`/library/${c.slug}`}
              className={`book ${pick ? "pick" : ""} ${down.has(c.slug) ? "laid" : ""}`}
              aria-current={pick ? "page" : undefined}
              style={{ height: thick, marginRight: inset + 16, background: `linear-gradient(180deg, ${shade(c.color, 14)}, ${c.color} 45%, ${shade(c.color, -10)})` } as React.CSSProperties}
            >
              <span className="emblem">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: COURSE_ICONS[c.icon] || COURSE_ICONS.book }} />
              </span>
              <span className="grow" style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="book-name">{c.name}</span>
                <span className="book-bar"><span style={{ width: `${Math.max(2, p.pct)}%` }} /></span>
              </span>
              <span className="book-count">{state}</span>
              {p.done > 0 && <span className="ribbon" aria-hidden="true" />}
            </Link>
          );
        })}
        <Link href="/new" className="book ghost" title="Draft a new course">+ New course</Link>
        <span className="pile-base" aria-hidden="true" />
      </nav>
      {standing.open.length > OPEN_COURSE_LIMIT && (
        <div className="note" style={{ fontSize: 13 }}>
          <b>{standing.open.length} courses are open.</b> The plan shares your hours between all of them. Stability asks for {OPEN_COURSE_LIMIT} at a time: you can lay one down and take it up again later, with nothing lost.
        </div>
      )}
    </>
  );
}
