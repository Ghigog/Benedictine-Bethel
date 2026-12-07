import Link from "next/link";
import { redirect } from "next/navigation";
import { Room, CourseCover } from "@/components/Room";
import { DeskHeader } from "@/components/DeskTop";
import { Stamps, XpBar } from "@/components/Stamps";
import { deskData, sessionHref, sessionVerb } from "@/lib/server/desk";
import { getCourse } from "@/lib/server/vault";
import { niceDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default function Desk() {
  const d = deskData();
  if (!d.settings.onboarded && d.courseCount === 0) redirect("/welcome");
  const next = d.next;
  const course = next ? getCourse(next.courseSlug) : null;
  const isToday = next?.date === d.today;
  return (
    <Room
      name="The Porter's Desk"
      doodles="desk"
      top={
        <>
          <DeskHeader weekday={d.weekday} day={d.day} month={d.month} />
          <div className="panel" style={{ padding: "10px 10px 8px" }}>
            <div className="lbl row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
              <span>Study stamps</span>
              <span style={{ color: "var(--blue)" }}>
                {d.prof.streak.days} day{d.prof.streak.days === 1 ? "" : "s"}
                {d.prof.streak.shieldsUsed ? ` · ${d.prof.streak.shieldsUsed} shield${d.prof.streak.shieldsUsed > 1 ? "s" : ""}` : ""}
              </span>
            </div>
            <Stamps stamps={d.prof.stamps} />
          </div>
          <XpBar level={d.prof.level.level} pct={d.prof.level.pct} xp={d.prof.xp} />
          <div className="lbl">{d.prof.level.rank} · {d.prof.level.next - d.prof.xp} XP to level {d.prof.level.level + 1}</div>
        </>
      }
    >
      <p className="lbl enter" style={{ fontSize: 14, color: "var(--ink-3)" }}>{d.greet}</p>

      {d.prof.ret.returning && (
        <div className="note warm enter" style={{ "--sd": ".05s" } as React.CSSProperties}>
          <b>Return bonus.</b> Your first task today earns double XP. Nothing is overdue: the plan starts from today.
        </div>
      )}

      {next && course ? (
        <Link href={sessionHref(next)} className="letter enter" style={{ "--sd": ".1s" } as React.CSSProperties} aria-label={`Open: ${next.title}`}>
          <div className={`panel ${isToday ? "cursor" : ""}`}>
            <div className="flap" />
            <CourseCover color={course.color} icon={course.icon} />
            <div className="grow">
              <div className="kicker">
                {next.course} · {next.kind === "unlock" ? `Module ${toNum(next.module)}` : lessonCode(next.lessonId)} · {isToday ? "Today" : niceDate(next.date)}
              </div>
              <div className="title-l">{next.title}</div>
              <div className="lbl">{sessionVerb(next)} · {next.minutes} min</div>
            </div>
          </div>
        </Link>
      ) : (
        <div className="panel pad enter">
          <div className="title-l">{d.courseCount ? "Every lesson is done." : "Every university starts with one course."}</div>
          <p className="lbl">{d.courseCount ? "Unlock the next module from the Library, or draft a new course." : "Name a subject at the Drafting Table and Compass will draw up the course and its reading list."}</p>
        </div>
      )}

      {next ? (
        <Link href={sessionHref(next)} className="btn enter" style={{ "--sd": ".15s" } as React.CSSProperties}>
          {next.kind === "viva" ? "Enter the Examination Hall" : next.kind === "unlock" ? "Unlock the module" : isToday ? "Start reading" : "Start early"}
        </Link>
      ) : (
        <Link href={d.courseCount ? "/library" : "/new"} className="btn enter">{d.courseCount ? "Open the Library" : "Found your first course"}</Link>
      )}

      <div className="row2 enter" style={{ "--sd": ".2s" } as React.CSSProperties}>
        <Link href="/library" className="btn alt">Library</Link>
        <Link href="/week" className="btn alt grey">This week</Link>
      </div>

      {!d.hasKey && d.courseCount > 0 && (
        <Link href="/settings#claude" className="note enter" style={{ "--sd": ".25s", color: "inherit" } as React.CSSProperties}>
          <b style={{ color: "var(--blue)" }}>Set up Claude</b> to write new exercises, unlock modules and sit the Viva Voce. Reading works without it.
        </Link>
      )}

      {d.todays.length > 1 && (
        <div className="stack enter" style={{ "--sd": ".3s" } as React.CSSProperties}>
          <div className="dayhead">Also today</div>
          {d.todays.slice(1).map((s, i) => (
            <Link key={i} href={sessionHref(s)} className="sess">
              <i style={{ background: s.color }} />
              <div className="grow">
                <b>{s.title}</b>
                <div className="lbl">{s.course} · {sessionVerb(s)} · {s.minutes} min</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Room>
  );
}

function toNum(n: number) {
  const r: [number, string][] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of r) while (n >= v) { out += s; n -= v; }
  return out;
}

function lessonCode(id: string | null) {
  if (!id) return "";
  const [, m, n] = id.split("/");
  return `${m.toUpperCase()}.${n}`;
}
