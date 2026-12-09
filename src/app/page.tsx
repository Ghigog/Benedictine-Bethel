import Link from "next/link";
import { ClaudeGate } from "@/components/SettingsPanels";
import { redirect } from "next/navigation";
import { Room, CourseCover } from "@/components/Room";
import { DeskHeader } from "@/components/DeskTop";
import { Stamps, RankLine } from "@/components/Stamps";
import { deskData, sessionHref, sessionVerb } from "@/lib/server/desk";
import { getCourse } from "@/lib/server/vault";
import { niceDate } from "@/lib/dates";
import { getJob, unlockKey } from "@/lib/server/jobs";

export const dynamic = "force-dynamic";

export default function Desk() {
  const d = deskData();
  if (!d.settings.onboarded && d.courseCount === 0) redirect("/welcome");
  const next = d.next;
  const course = next ? getCourse(next.courseSlug) : null;
  const isToday = next?.date === d.today;
  const writing = next?.kind === "unlock" && getJob(unlockKey(next.courseSlug, next.module!))?.status === "running";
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
          <RankLine rank={d.prof.rank} lapsed={d.prof.lapsed} />
          {d.prof.rank.next && <div className="lbl">Next: {d.prof.rank.next.name}. {d.prof.rank.next.hint}</div>}
        </>
      }
    >
      <p className="lbl enter" style={{ fontSize: 14, color: "var(--ink-3)" }}>{d.greet}</p>

      {d.prof.lapsed && (
        <div className="note enter" style={{ "--sd": ".05s" } as React.CSSProperties}>
          <b>Your rank has lapsed.</b> Two weeks went by without your hours. Keep them for one week and it is restored. Nothing you have done is lost.
        </div>
      )}

      {next && course ? (
        <Link href={sessionHref(next)} className="letter enter" style={{ "--sd": ".1s" } as React.CSSProperties} aria-label={`Open: ${next.title}`}>
          <div className={`panel ${isToday ? "cursor" : ""}`}>
            <div className="flap" />
            <CourseCover color={course.color} icon={course.icon} />
            <div className="grow">
              <div className="kicker">
                {next.course} · {next.kind === "unlock" ? `Module ${toNum(next.module)}` : next.kind === "capstone" || next.kind === "defence" ? "Capstone" : next.kind === "reading" ? `Module ${toNum(next.module)} reading` : lessonCode(next.lessonId)} · {isToday ? "Today" : niceDate(next.date)}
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
          {next.kind === "viva" || next.kind === "defence" ? "Enter the Examination Hall" : next.kind === "capstone" ? "See the Capstone" : next.kind === "reading" ? "Open the reading" : next.kind === "unlock" ? (writing ? "Module being written: see progress" : "Unlock the module") : isToday ? "Start reading" : "Start early"}
        </Link>
      ) : (
        <Link href={d.courseCount ? "/library" : "/new"} className="btn enter">{d.courseCount ? "Open the Library" : "Found your first course"}</Link>
      )}

      <div className="row2 enter" style={{ "--sd": ".2s" } as React.CSSProperties}>
        <Link href="/library" className="btn alt">Library</Link>
        <Link href="/week" className="btn alt grey">This week</Link>
      </div>

      {!d.hasKey && d.courseCount > 0 && (
        <div className="enter" style={{ "--sd": ".25s" } as React.CSSProperties}><ClaudeGate why="Connect Claude to write new exercises, unlock modules and sit the Viva Voce. Reading works without it." /></div>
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
