"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { studySpan as span } from "@/lib/dates";

export type CalDay = { date: string; letter: string; wd: number; mark: "ink" | "gold" | null; today: boolean };

const DAY = 24 * 60;
const STEP = 10;

/** The desk calendar on the Study screen: today's date, this week's study days (tap one to make it a study or rest day),
    and when the day's session sits, dragged along a day-and-night bar. */
export function StudyCalendar({
  day,
  weekday,
  month,
  year,
  week,
  studyDays,
  weeklyHours,
  studyStart,
}: {
  day: number;
  weekday: string;
  month: string;
  year: number;
  week: CalDay[];
  studyDays: number[];
  weeklyHours: number;
  studyStart: number;
}) {
  const router = useRouter();
  const [days, setDays] = useState(studyDays);
  const [start, setStart] = useState(studyStart);
  const dur = Math.min(DAY, Math.max(STEP, Math.round(((weeklyHours / Math.max(1, days.length)) * 60) / 5) * 5));

  async function saveDays(next: number[]) {
    setDays(next);
    play("tap");
    await api("/api/settings", "POST", { studyDays: next });
    router.refresh();
  }

  return (
    <div className="cal" aria-label="Calendar">
      <div className="cal-rings" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="cal-sheet">
        <div className="cal-head">
          <b>{month}</b> <span>{year}</span>
        </div>
        <div className="cal-body">
          <div className="cal-day">
            <span className="spark s1" aria-hidden="true">✦</span>
            <span className="spark s2" aria-hidden="true">✧</span>
            <span className="spark s3" aria-hidden="true">✦</span>
            <div className="cal-num">{day}</div>
            <div className="cal-wd">{weekday}</div>
          </div>
          <div className="cal-week" role="group" aria-label="Study days this week">
            {week.map((d) => {
              const study = days.includes(d.wd);
              const cls = d.mark === "gold" ? "gold" : d.mark === "ink" ? "ink" : study ? "" : "rest";
              return (
                <button
                  key={d.date}
                  type="button"
                  className="cal-d"
                  aria-pressed={study}
                  aria-label={`${d.date}: ${study ? "study day" : "rest day"}${d.today ? ", today" : ""}`}
                  title={study ? "Study day. Tap to rest." : "Rest day. Tap to study."}
                  onClick={() => {
                    const next = study ? days.filter((x) => x !== d.wd) : [...days, d.wd].sort();
                    if (next.length) saveDays(next);
                  }}
                >
                  <span className="cal-l">{d.letter}</span>
                  <span className={`dot ${cls} ${d.today ? "today" : ""}`}>{d.mark === "gold" ? "★" : d.mark === "ink" ? "✓" : study ? "" : "rest"}</span>
                </button>
              );
            })}
          </div>
          <DayBar start={start} dur={dur} onChange={setStart} />
        </div>
      </div>
    </div>
  );
}

function DayBar({ start, dur, onChange }: { start: number; dur: number; onChange: (m: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const saved = useRef(start);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clamp = (m: number) => Math.min(DAY - dur, Math.max(0, Math.round(m / STEP) * STEP));
  const mid = (start + dur / 2) / DAY;

  function save(m: number) {
    if (m === saved.current) return;
    saved.current = m;
    api("/api/settings", "POST", { studyStart: m }).catch(() => {});
  }
  function at(clientX: number) {
    const r = track.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const m = clamp(x * DAY - dur / 2);
    onChange(m);
    return m;
  }

  return (
    <div className="daybar">
      <div className="daybar-tip" style={{ left: `${mid * 100}%` }} aria-hidden="true">
        {span(start, dur)}
      </div>
      <div
        ref={track}
        className="daybar-track"
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          at(e.clientX);
          play("tap");
        }}
        onPointerMove={(e) => {
          if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) at(e.clientX);
        }}
        onPointerUp={(e) => save(at(e.clientX))}
      >
        <span className="moon l" aria-hidden="true">☾</span>
        <span className="sun" aria-hidden="true">☀</span>
        <span className="moon r" aria-hidden="true">☾</span>
        <button
          type="button"
          className="daybar-knob"
          style={{ left: `${mid * 100}%` }}
          role="slider"
          aria-label="When you study"
          aria-valuemin={0}
          aria-valuemax={DAY - dur}
          aria-valuenow={start}
          aria-valuetext={span(start, dur)}
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 15 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -15 : 0;
            if (!d) return;
            e.preventDefault();
            const m = clamp(start + d);
            onChange(m);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => save(m), 500);
          }}
        />
      </div>
      <div className="daybar-ticks" aria-hidden="true">
        <span>12 am</span>
        <span>6 am</span>
        <span>12 pm</span>
        <span>6 pm</span>
        <span>12 am</span>
      </div>
    </div>
  );
}
