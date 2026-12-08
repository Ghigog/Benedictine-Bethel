import Link from "next/link";
import { Room } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { RankLine } from "@/components/Stamps";
import { profile, allEvents } from "@/lib/server/events";
import { getSettings } from "@/lib/server/settings";
import { SEALS, RANKS } from "@/lib/game";
import { listCourses, courseProgress } from "@/lib/server/vault";

export const dynamic = "force-dynamic";

const SPROUT_LINES = [
  "A seed in fresh soil. One study day and it wakes up.",
  "Sprouting. Keep the days coming and it grows its first leaves.",
  "Leafy and proud. A week of study and counting.",
  "In full bloom. A month of steady study.",
];
const WILTED_LINE = "Wilting. Two weeks went by without your hours. Keep them for one week and it stands up again.";

export default function Study() {
  const s = getSettings();
  const p = profile(s.studyDays);
  const stage = p.streak.days >= 30 ? 3 : p.streak.days >= 7 ? 2 : p.streak.days >= 1 ? 1 : 0;
  const events = allEvents();
  const distinctions = events.filter((e) => e.type === "viva" && e.meta?.verdict === "Pass with Distinction").length;
  const hours = Math.round(listCourses().reduce((a, c) => a + c.modules.flatMap((m) => m.lessons).filter((l) => l.completed).reduce((b, l) => b + l.hours, 0), 0));
  const courses = listCourses();

  return (
    <Room
      name="The Study"
      doodles="study"
      top={
        <>
          <div className="window" aria-hidden="true">
            <span className="cloud" style={{ top: 22, width: 60 }} />
            <span className="cloud" style={{ top: 70, width: 90, animationDelay: "-12s" }} />
            <span className="cloud" style={{ top: 120, width: 50, animationDelay: "-22s" }} />
          </div>
          <div className="row" style={{ marginTop: -70, alignItems: "flex-end", position: "relative" }}>
            <Mascot kind="sprout" size={110} stage={stage} className={p.lapsed ? "wilted" : ""} />
            <div className="grow" style={{ paddingBottom: 6 }}>
              <div className="title-l">{s.name}</div>
              <div className="lbl">{p.rank.rank}{p.lapsed ? " · lapsed" : ""}</div>
            </div>
          </div>
          <RankLine rank={p.rank} lapsed={p.lapsed} />
          <div className="lbl">{p.lapsed ? WILTED_LINE : SPROUT_LINES[stage]}</div>
        </>
      }
    >
      <div className="row2">
        <Stat n={p.streak.days} label="day streak" />
        <Stat n={p.lessonsPassed} label="lessons passed" />
        <Stat n={distinctions} label="distinctions" />
        <Stat n={hours} label="hours of study" />
      </div>

      <div className="stack">
        <div className="dayhead">Seal cabinet · {p.seals.size}/{SEALS.length}</div>
        <div className="cabinet">
          {SEALS.map((x) => {
            const has = p.seals.has(x.id);
            return (
              <div key={x.id} className="seal-item" title={x.hint}>
                <div className={`sl ${has ? "has" : "no"}`} style={{ width: "100%" }}>{has ? x.glyph : "?"}</div>
                <span>{has ? x.name : x.hint}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel pad stack" style={{ gap: 6 }}>
        <b>Rank</b>
        <p className="lbl" style={{ margin: 0 }}>
          {p.rank.rank} now{p.lapsed ? ", lapsed until you keep your hours for a week" : ""}.{p.rank.next ? ` ${p.rank.next.name} next: ${p.rank.next.hint}` : " The top of the ladder."} A rank is earned only by work defended before the Examiner.
        </p>
        <div className="chips">
          {RANKS.map((r, i) => (
            <span key={r.name} className={`chip ${p.rank.index >= i ? "on" : ""}`} title={r.hint}>{r.name}</span>
          ))}
        </div>
      </div>

      <div className="stack">
        <div className="dayhead">Courses</div>
        {courses.map((c) => {
          const pr = courseProgress(c);
          return (
            <Link key={c.slug} href={`/library/${c.slug}`} className="sess">
              <i style={{ background: c.color }} />
              <div className="grow">
                <b>{c.name}</b>
                <div className="bar" style={{ marginTop: 6, height: 8 }}><div className="fill gfill" style={{ width: `${Math.max(2, pr.pct)}%` }} /></div>
              </div>
              <span className="lbl">{pr.modulesDone}/{c.modules.length} modules</span>
            </Link>
          );
        })}
      </div>
    </Room>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="panel pad" style={{ textAlign: "center" }}>
      <div style={{ fontSize: 30, fontWeight: 800, color: "var(--blue)", lineHeight: 1 }}>{n}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}
