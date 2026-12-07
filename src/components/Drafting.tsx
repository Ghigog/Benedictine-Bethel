"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, streamPost } from "@/lib/client/api";
import { renderMarkdown } from "@/lib/markdown";
import { play } from "@/lib/client/sound";
import { useReward } from "./Reward";
import { UnlockModule } from "./UnlockModule";

type Depths = Record<string, { label: string; modules: string; hint: string }>;
type Made = { slug: string; name: string; modules: { number: number; numeral: string; title: string; subtitle: string }[]; totalHours: number | null };

export function Drafting({ depths, sources: initial, weeklyHours, hasKey }: { depths: Depths; sources: { name: string; rel: string; kind: string }[]; weeklyHours: number; hasKey: boolean }) {
  const [subject, setSubject] = useState("");
  const [depth, setDepth] = useState("standard");
  const [sources, setSources] = useState(initial);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [text, setText] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, fire] = useReward();
  const html = useMemo(() => (text ? renderMarkdown(text) : ""), [text]);

  async function upload(files: FileList) {
    const f = new FormData();
    f.set("course", "Unsorted");
    [...files].forEach((x) => f.append("files", x));
    try {
      const r = await api<{ saved: { name: string; rel: string; kind: string }[] }>("/api/sources", "POST", f);
      setSources((s) => [...r.saved, ...s]);
      setPicked((p) => new Set([...p, ...r.saved.map((x) => x.rel)]));
      play("clunk");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function draft() {
    setBusy(true);
    setErr(null);
    setText("");
    play("whoosh");
    try {
      const r = await streamPost("/api/courses/draft", { subject, depth, weeklyHours, sources: [...picked] }, (e) => {
        if (e.type === "text") setText((t) => (t || "") + String(e.text));
      });
      setMade(r.course as Made);
      play("fanfare");
      fire(60, "Course drafted", { glyph: "△" });
    } catch (e) {
      setErr((e as Error).message);
      setText(null);
      play("notyet");
    } finally {
      setBusy(false);
    }
  }

  if (!hasKey)
    return (
      <Link href="/settings#claude" className="note" style={{ color: "inherit" }}>
        <b style={{ color: "var(--blue)" }}>Set up Claude</b> first. Compass uses Claude to draw up the syllabus.
      </Link>
    );

  if (made)
    return (
      <div className="stack">
        {toast}
        <div className="note warm"><b>{made.name}</b> is on your shelf: {made.modules.length} modules{made.totalHours ? `, ${made.totalHours} hours` : ""}.</div>
        {made.modules.map((m, i) => (
          <div key={m.number} className="mod-card" style={{ animationDelay: `${i * 0.06}s` }}>
            <b>{m.numeral}</b>
            <div>
              <div style={{ fontWeight: 700 }}>{m.title}</div>
              {m.subtitle && <div className="lbl">{m.subtitle}</div>}
            </div>
          </div>
        ))}
        {made.modules[0] && <UnlockModule slug={made.slug} module={made.modules[0].number} numeral={made.modules[0].numeral} hasKey />}
        <Link href={`/library/${made.slug}`} className="btn alt">Open in the Library</Link>
      </div>
    );

  return (
    <div className="stack">
      {toast}
      {text === null ? (
        <>
          <label className="field">
            <span className="lbl">Subject</span>
            <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Byzantine History, Music Theory, Stoicism" maxLength={300} />
          </label>
          <div className="field">
            <span className="lbl">Depth: {depths[depth].hint}</span>
            <div className="seg">
              {Object.entries(depths).map(([k, d]) => (
                <button key={k} className={depth === k ? "on" : ""} onClick={() => { setDepth(k); play("tap"); }}>{d.label}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="lbl">Sources Claude should build from (optional)</span>
            {sources.length > 0 && (
              <div className="chips">
                {sources.map((s) => (
                  <button
                    key={s.rel}
                    className={`chip ${picked.has(s.rel) ? "on" : ""}`}
                    aria-pressed={picked.has(s.rel)}
                    onClick={() => setPicked((p) => { const n = new Set(p); if (n.has(s.rel)) n.delete(s.rel); else n.add(s.rel); return n; })}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
            <label className="drop" style={{ cursor: "pointer", padding: 12 }}>
              <input type="file" multiple accept=".pdf,.md,.markdown,.txt" hidden onChange={(e) => e.target.files && upload(e.target.files)} />
              Add a PDF or notes
            </label>
          </div>
          <button className="btn" disabled={busy || subject.trim().length < 2} onClick={draft}>Draw up the syllabus</button>
        </>
      ) : (
        <>
          <div className="lbl" aria-live="polite">{busy ? "Compass is drawing… this takes a couple of minutes." : ""}</div>
          <div className="stream-box">{text ? <div className="prose" dangerouslySetInnerHTML={{ __html: html }} /> : <span className="typing"><i /><i /><i /></span>}</div>
        </>
      )}
      {err && <div className="note err">{err}</div>}
    </div>
  );
}
