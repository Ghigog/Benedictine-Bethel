"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { JobState } from "@/lib/server/jobs";
import { streamPost } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { Mascot } from "./Mascot";

/**
 * "Update to the new lesson rules" for a module whose lessons were written before them. Asks first, then runs on the
 * server; leaving the page doesn't stop it. Passed lessons are never touched, and the module as it was is kept aside.
 */
export function UpdateModule({ slug, module, numeral, lessons, hasKey, job = null }: { slug: string; module: number; numeral: string; lessons: { number: number; title: string }[]; hasKey: boolean; job?: JobState | null }) {
  const router = useRouter();
  const running = job?.status === "running";
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(running);
  const [stage, setStage] = useState<{ label: string; step: number; steps: number }>(job?.stage || { label: "Starting", step: 0, steps: 1 });
  const [err, setErr] = useState<string | null>(job && !running && job.status !== "done" ? job.error || null : null);
  const [done, setDone] = useState<{ count: number; noExercise: number[] } | null>(null);
  const watching = useRef<AbortController | null>(null);

  async function follow(start: boolean) {
    watching.current?.abort();
    const ctl = (watching.current = new AbortController());
    setBusy(true);
    setErr(null);
    try {
      const url = `/api/courses/${slug}/update`;
      const r = await streamPost(
        start ? url : `${url}?module=${module}`,
        start ? { module } : null,
        (e) => {
          if ((e.type === "snapshot" || e.type === "stage") && (e.stage || e.label))
            setStage((e.stage as typeof stage) || { label: String(e.label), step: Number(e.step) || 0, steps: Number(e.steps) || 1 });
        },
        { method: start ? "POST" : "GET", signal: ctl.signal },
      );
      setDone({ count: ((r.lessons as unknown[]) || []).length, noExercise: (r.noExercise as number[]) || [] });
      setBusy(false);
      play("fanfare");
      void fetch(`/api/courses/${slug}/update?module=${module}`, { method: "DELETE" });
      setTimeout(() => router.refresh(), 2500);
    } catch (e) {
      if (ctl.signal.aborted) return;
      setErr((e as Error).message);
      setBusy(false);
      play("notyet");
    }
  }

  useEffect(() => {
    if (running) void follow(false);
    return () => watching.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  if (done)
    return (
      <div className="note warm">
        <b>Module {numeral} is up to date.</b> {done.count} {done.count === 1 ? "lesson was" : "lessons were"} updated. The lessons as they were are kept beside the module, in a folder named "Module {numeral} (before the new rules …)".
        {done.noExercise.length > 0 && ` Lesson ${done.noExercise.join(", ")} has no exercise yet: open it and write one.`}
      </div>
    );

  if (busy) {
    const pct = Math.min(97, Math.round(((stage.step + 0.5) / Math.max(1, stage.steps)) * 100));
    return (
      <div className="panel pad row" aria-live="polite">
        <Mascot kind="worm" size={56} busy />
        <div className="grow">
          <div className="lbl" style={{ fontWeight: 800 }}>{stage.label}…</div>
          <div className="bar" style={{ marginTop: 6 }}><div className="fill" style={{ width: `${Math.max(4, pct)}%` }} /></div>
          <div className="lbl" style={{ marginTop: 4 }}>Nothing changes until every lesson is rewritten. It keeps going if you leave.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="pad stack" style={{ gap: 8 }}>
      {!asking ? (
        <button className="btn alt" onClick={() => setAsking(true)} disabled={!hasKey} title={hasKey ? undefined : "Connect Claude in Settings first"}>
          Update to the new lesson rules ({lessons.length} {lessons.length === 1 ? "lesson" : "lessons"})
        </button>
      ) : (
        <div className="panel pad stack" style={{ gap: 6 }}>
          <b>Update Module {numeral}?</b>
          <span className="lbl">
            Claude rewrites {lessons.length === 1 ? "this lesson" : "these lessons"} as Point, Evidence, Explain, with the books quoted beside their points, fewer formulas, and a Lab board. The teaching stays the same. Lessons you have passed are left as they are.
          </span>
          <ul className="lbl" style={{ margin: 0 }}>
            {lessons.map((l) => <li key={l.number}>Lesson {l.number}: {l.title}</li>)}
          </ul>
          <span className="lbl">
            Your reflections, Viva notes and progress stay with each lesson, and exercises you have started are kept. The module as it is now is kept in a folder beside it. Export your vault from Settings first if you want a copy of your own. It costs a few Claude calls per lesson.
          </span>
          <div className="stack" style={{ gap: 6 }}>
            <button className="btn" onClick={() => { play("whoosh"); setAsking(false); void follow(true); }}>Update {lessons.length === 1 ? "it" : "them"}</button>
            <button className="btn alt" onClick={() => setAsking(false)}>Not now</button>
          </div>
        </div>
      )}
      {err && <div className="note err"><b>Module {numeral} wasn't updated.</b> {err}</div>}
    </div>
  );
}
