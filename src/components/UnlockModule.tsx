"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { streamPost } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { Mascot } from "./Mascot";

const LINES = ["Reading the syllabus…", "Pulling books from the stacks…", "Laying out the lessons…", "Writing the anchors and heuristics…", "Checking the hours add up…", "Binding the pages…"];

export function UnlockModule({ slug, module, numeral, hasKey, auto = false }: { slug: string; module: number; numeral: string; hasKey: boolean; auto?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [chars, setChars] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ title: string }[] | null>(null);

  async function go() {
    setBusy(true);
    setErr(null);
    play("whoosh");
    try {
      const r = await streamPost(`/api/courses/${slug}/unlock`, { module }, (e) => {
        if (e.type === "progress") setChars(Number(e.chars) || 0);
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
      <a className="note" href="/settings#claude" style={{ color: "inherit" }}>
        <b style={{ color: "var(--blue)" }}>Set up Claude</b> to unlock Module {numeral}. Claude writes its lessons from the syllabus.
      </a>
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

  const pct = Math.min(96, Math.round((chars / 40000) * 100));
  return (
    <div className="stack">
      {busy ? (
        <div className="panel pad row" aria-live="polite">
          <Mascot kind="worm" size={64} busy />
          <div className="grow">
            <div className="lbl" style={{ fontWeight: 800 }}>{LINES[Math.min(LINES.length - 1, Math.floor(pct / 17))]}</div>
            <div className="bar" style={{ marginTop: 6 }}><div className="fill" style={{ width: `${Math.max(4, pct)}%` }} /></div>
            <div className="lbl" style={{ marginTop: 4 }}>This takes a minute or two. You can leave the page; the lessons will be waiting.</div>
          </div>
        </div>
      ) : (
        <button className={`btn ${auto ? "ding-go" : ""}`} onClick={go}>Unlock Module {numeral}</button>
      )}
      {err && <div className="note err">{err}</div>}
    </div>
  );
}
