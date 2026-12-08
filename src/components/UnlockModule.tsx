"use client";
import { ClaudeGate } from "./SettingsPanels";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { streamPost } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { Mascot } from "./Mascot";


export function UnlockModule({ slug, module, numeral, hasKey, auto = false, redo = false }: { slug: string; module: number; numeral: string; hasKey: boolean; auto?: boolean; redo?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [chars, setChars] = useState(0);
  const stageStart = useRef(0);
  const latest = useRef(0);
  const [stage, setStage] = useState<{ label: string; step: number; steps: number }>({ label: "Reading the syllabus", step: 0, steps: 1 });
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ title: string }[] | null>(null);

  async function go() {
    setBusy(true);
    setErr(null);
    play("whoosh");
    try {
      const r = await streamPost(`/api/courses/${slug}/unlock`, { module, redo }, (e) => {
        if (e.type === "progress") setChars((latest.current = Number(e.chars) || 0));
        if (e.type === "stage") stageStart.current = latest.current;
        if (e.type === "stage") setStage({ label: String(e.label), step: Number(e.step) || 0, steps: Number(e.steps) || 1 });
      });
      setDone((r.lessons as { title: string }[]) || []);
      play("fanfare");
      setTimeout(() => router.refresh(), 1600);
    } catch (e) {
      setErr((e as Error).message);
      play("notyet");
    } finally {
      setBusy(false);
    }
  }

  if (!hasKey)
    return (
      <ClaudeGate why={`Claude writes the lessons for Module ${numeral}. Connect it here first.`} />
    );

  if (done)
    return (
      <div className="stack">
        <div className="note warm"><b>Module {numeral} is open.</b> {done.length} lessons are on the shelf.</div>
        {done.map((l, i) => (
          <div key={i} className="mod-card" style={{ animationDelay: `${i * 0.08}s` }}>
            <b>{i + 1}</b>
            <span>{l.title}</span>
          </div>
        ))}
      </div>
    );

  // each lesson and exercise is one step; within a step, creep forward as text arrives
  const within = Math.min(0.9, (chars - stageStart.current) / (stage.step ? 9000 : 400));
  const pct = Math.min(97, Math.round(((stage.step + within) / Math.max(1, stage.steps)) * 100));
  return (
    <div className="stack">
      {busy ? (
        <div className="panel pad row" aria-live="polite">
          <Mascot kind="worm" size={64} busy />
          <div className="grow">
            <div className="lbl" style={{ fontWeight: 800 }}>{stage.label}…</div>
            <div className="bar" style={{ marginTop: 6 }}><div className="fill" style={{ width: `${Math.max(4, pct)}%` }} /></div>
            <div className="lbl" style={{ marginTop: 4 }}>Each lesson is written in full, then its first exercise. This takes several minutes. You can leave the page; the lessons will be waiting.</div>
          </div>
        </div>
      ) : (
        redo ? (
          <button className="btn small alt" style={{ alignSelf: "flex-start" }} onClick={go}>Rewrite Module {numeral}</button>
        ) : (
          <button className={`btn ${auto ? "ding-go" : ""}`} onClick={go}>Unlock Module {numeral}</button>
        )
      )}
      {err && <div className="note err">{err}</div>}
    </div>
  );
}
