"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, streamPost } from "@/lib/client/api";
import { renderMarkdown } from "@/lib/markdown";
import { play } from "@/lib/client/sound";
import { useReward } from "./Reward";
import { Mascot } from "./Mascot";

type Stage = "read" | "exercise" | "viva" | "done";

export function Reader(props: {
  lessonId: string;
  courseSlug: string;
  stage: Stage;
  main: string;
  exercises: { title: string; html: string }[];
  hasKey: boolean;
  nextLesson: { id: string; title: string } | null;
  vivaDone: boolean;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(props.stage);
  const [tab, setTab] = useState<number>(props.stage === "exercise" && props.exercises.length ? props.exercises.length : 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [writing, setWriting] = useState<string | null>(null);
  const [focus, setFocus] = useState("");
  const [toast, fire] = useReward();
  const top = useRef<HTMLDivElement>(null);
  const exCount = props.exercises.length;
  const NEW = exCount + 1;

  const liveHtml = useMemo(() => (writing ? renderMarkdown(writing.replace(/^```(?:markdown)?\s*\n?/, "")) : ""), [writing]);

  function pick(i: number) {
    setTab(i);
    play("tap");
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function mark(step: "read" | "exercise") {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ xp: number; bonus: boolean; already?: boolean }>(`/api/lessons/${props.lessonId}`, "POST", { step });
      play("stamp");
      if (r.xp) fire(r.xp, step === "read" ? "Lesson read" : "Exercise done", { bonus: r.bonus, glyph: step === "read" ? "¶" : "✎" });
      setStage(step === "read" ? "exercise" : "viva");
      if (step === "read" && exCount) pick(exCount);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function write() {
    setBusy(true);
    setErr(null);
    setWriting("");
    play("whoosh");
    try {
      await streamPost(`/api/lessons/${props.lessonId}/exercise`, { focus }, (e) => {
        if (e.type === "text") setWriting((w) => (w || "") + String(e.text));
      });
      play("correct");
      setFocus("");
      router.refresh();
      setTimeout(() => {
        setWriting(null);
        setTab(exCount + 1);
      }, 400);
    } catch (e) {
      setErr((e as Error).message);
      setWriting(null);
      play("notyet");
    } finally {
      setBusy(false);
    }
  }

  const tabs = ["Lesson", ...props.exercises.map((e) => e.title.replace(/^Exercise\s+([IVXLC]+).*/i, "Exercise $1"))];

  return (
    <div className="stack" ref={top}>
      {toast}
      <div className="tabs seg" role="tablist" style={{ gridAutoColumns: "max-content" }}>
        {tabs.map((t, i) => (
          <button key={i} role="tab" aria-selected={tab === i} className={tab === i ? "on" : ""} onClick={() => pick(i)} style={{ padding: "0 14px" }}>
            {t}
          </button>
        ))}
        {props.hasKey && (
          <button role="tab" aria-selected={tab === NEW} className={tab === NEW ? "on" : ""} onClick={() => pick(NEW)} style={{ padding: "0 14px" }}>
            + New exercise
          </button>
        )}
      </div>

      {stage === "viva" && (
        <Link href={`/viva/${props.lessonId}`} className="note warm" style={{ color: "inherit" }}>
          <b>Ready for the Viva Voce.</b> The Examiner will ask about your exercise. Bring your work.
        </Link>
      )}
      {stage === "done" && (
        <div className="note warm">
          <b>Passed.</b> {props.vivaDone && <Link href={`/viva/${props.lessonId}`}>Read the Examiner's notes</Link>}
        </div>
      )}

      {tab === 0 && (
        <>
          <article className="prose enter" dangerouslySetInnerHTML={{ __html: props.main }} />
          {stage === "read" && (
            <button className="btn" disabled={busy} onClick={() => mark("read")}>
              I've read it
            </button>
          )}
          {stage !== "read" && exCount > 0 && (
            <button className="btn alt" onClick={() => pick(exCount)}>Go to the exercise</button>
          )}
        </>
      )}

      {tab > 0 && tab <= exCount && (
        <>
          <article className="prose enter" key={tab}>
            <h1>{props.exercises[tab - 1].title}</h1>
            <div dangerouslySetInnerHTML={{ __html: props.exercises[tab - 1].html }} />
          </article>
          {(stage === "read" || stage === "exercise") && (
            <button className="btn" disabled={busy} onClick={() => mark("exercise")}>
              I've done the exercise
            </button>
          )}
          {stage === "viva" && <Link className="btn" href={`/viva/${props.lessonId}`}>Enter the Examination Hall</Link>}
        </>
      )}

      {tab === NEW && (
        <div className="stack enter">
          {writing === null ? (
            <>
              <div className="panel pad row">
                <Mascot kind="worm" size={64} />
                <div className="grow lbl">
                  Claude writes a fresh exercise for this lesson, in the same style as your others. It's saved into the lesson file.
                </div>
              </div>
              <label className="field">
                <span className="lbl">Anything to focus on? (optional)</span>
                <input className="input" name="exercise-focus" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. something I can do at my desk in 30 minutes" maxLength={500} />
              </label>
              <button className="btn" disabled={busy} onClick={write}>Write Exercise {toRoman(exCount + 1)}</button>
            </>
          ) : (
            <div className="stream-box" aria-live="polite">
              {writing ? <div className="prose" dangerouslySetInnerHTML={{ __html: liveHtml }} /> : <span className="typing"><i /><i /><i /></span>}
            </div>
          )}
        </div>
      )}

      {!exCount && tab === 0 && stage !== "read" && stage !== "done" && (
        <div className="note">
          This lesson has no exercise yet.{" "}
          {props.hasKey ? <button className="btn small alt" onClick={() => pick(NEW)}>Write one</button> : "Set up Claude in Settings to write one."}{" "}
          <button className="btn small alt grey" disabled={busy} onClick={() => mark("exercise")}>I did my own</button>
        </div>
      )}

      {err && <div className="note err">{err}</div>}

      {props.nextLesson && stage === "done" && (
        <Link href={`/lesson/${props.nextLesson.id}`} className="sess">
          <i style={{ background: "var(--blue)" }} />
          <div className="grow">
            <b>Next: {props.nextLesson.title}</b>
          </div>
          <span aria-hidden>›</span>
        </Link>
      )}
    </div>
  );
}

function toRoman(n: number): string {
  const t: [number, string][] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let s = "";
  for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
  return s;
}
