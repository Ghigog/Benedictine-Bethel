import Link from "next/link";
import { Room } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { Rhythm, RedrawButton } from "@/components/Rhythm";
import { currentPlan, orderedCourses } from "@/lib/server/plan";
import { getSettings } from "@/lib/server/settings";
import { sessionHref, sessionVerb } from "@/lib/server/desk";
import { addDays, niceDate, weekday, ymd } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default function Week() {
  const today = ymd(new Date());
  const s = getSettings();
  const plan = currentPlan(today);
  const courses = orderedCourses(plan.courses);
  const horizon = addDays(today, 27);
  const soon = plan.sessions.filter((x) => x.date <= horizon);
  const byDate = new Map<string, typeof soon>();
  for (const x of soon) byDate.set(x.date, [...(byDate.get(x.date) || []), x]);
  // Recovery Periods are part of the rule: show the study days a course spends resting
  const restByDate = new Map<string, typeof plan.rests>();
  for (const r of plan.rests) {
    for (let d = r.from; d < r.until && d <= horizon; d = addDays(d, 1)) {
      if (d < today || !s.studyDays.includes(weekday(d))) continue;
      restByDate.set(d, [...(restByDate.get(d) || []), r]);
    }
  }
  const dates = [...new Set([...byDate.keys(), ...restByDate.keys()])].sort();
  // little coloured dots round Tick's face: one per session this week
  const week = plan.sessions.filter((x) => x.date <= addDays(today, 6));
  const dots = week.slice(0, 12).map((x, i) => ({ color: x.color, angle: (i / Math.max(1, Math.min(12, week.length))) * 360 }));
  const minutesWeek = week.reduce((a, x) => a + x.minutes, 0);

  return (
    <Room
      name="The Observatory"
      doodles="week"
      top={
        <>
          <div className="row">
            <Mascot kind="tick" size={110} dots={dots} />
            <div className="grow">
              <div className="title-l">This week</div>
              <div className="lbl">{week.length} session{week.length === 1 ? "" : "s"} · {Math.round(minutesWeek / 6) / 10} hours</div>
              <div className="lbl">Tick plans from today, so nothing is ever overdue.</div>
            </div>
          </div>
          <div className="stack" style={{ gap: 4 }}>
            {courses.map((c) => (
              <div key={c.slug} className="row lbl" style={{ gap: 8 }}>
                <i style={{ width: 10, height: 10, borderRadius: 5, background: c.color, display: "inline-block" }} />
                <span className="grow">{c.name}</span>
                <span>{plan.finish[`course:${c.slug}`] ? `unlocked lessons by ${niceDate(plan.finish[`course:${c.slug}`])}` : "all caught up"}</span>
              </div>
            ))}
          </div>
        </>
      }
    >
      <div className="panel pad">
        <Rhythm studyDays={s.studyDays} weeklyHours={s.weeklyHours} />
      </div>

      <div className="stack">
        {dates.map((date) => [date, byDate.get(date) || []] as const).map(([date, list]) => (
          <div key={date} className="stack" style={{ gap: 8 }}>
            <div className="dayhead">{date === today ? "Today" : date === addDays(today, 1) ? "Tomorrow" : niceDate(date)}</div>
            {list.map((x, i) => (
              <Link key={i} href={sessionHref(x)} className={`sess ${date === today ? "today" : ""}`}>
                <i style={{ background: x.color }} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <b>{x.title}</b>
                  <div className="lbl">{x.course} · {sessionVerb(x)} · {x.minutes} min</div>
                </div>
              </Link>
            ))}
            {(restByDate.get(date) || []).map((r, i) => (
              <div key={`rest-${i}`} className="sess rest">
                <i style={{ background: r.color, opacity: 0.4 }} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <b>Rest</b>
                  <div className="lbl">{r.course} · Recovery Period after {r.after} · study resumes {niceDate(r.until)}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
        {!soon.length && <div className="note">Nothing planned. Unlock a module or draft a course and Tick will fit it in.</div>}
      </div>

      <RedrawButton />
    </Room>
  );
}
