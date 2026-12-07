"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, streamPost } from "@/lib/client/api";
import { renderMarkdown } from "@/lib/markdown";
import { play } from "@/lib/client/sound";
import { useReward } from "./Reward";
import { UnlockModule } from "./UnlockModule";
import { ImportPanel } from "./SettingsPanels";

type Depths = Record<string, { label: string; modules: string; hint: string }>;
type Src = { name: string; rel: string; kind: string; drawer: string; title: string; author: string | null };
type Made = { slug: string; name: string; modules: { number: number; numeral: string; title: string; subtitle: string }[]; totalHours: number | null };

export function Drafting({ depths, sources: initial, weeklyHours, hasKey, booksRepo = "" }: { depths: Depths; sources: Src[]; weeklyHours: number; hasKey: boolean; booksRepo?: string }) {
  const [subject, setSubject] = useState("");
  const [depth, setDepth] = useState("standard");
  const [sources, setSources] = useState(initial);
  // a GitHub import refreshes the page: pick up the new books
  useEffect(() => setSources(initial), [initial]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [text, setText] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, fire] = useReward();
  const html = useMemo(() => (text ? renderMarkdown(text) : ""), [text]);

  async function upload(files: FileList) {
    const f = new FormData();
    f.set("course", "Library");
    [...files].forEach((x) => f.append("files", x));
    try {
      const r = await api<{ saved: Src[] }>("/api/sources", "POST", f);
      setSources((s) => [...r.saved.map((x) => ({ ...x, drawer: "Library" })), ...s]);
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
            <input className="input" name="course-subject" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Byzantine History, Music Theory, Stoicism" maxLength={300} />
          </label>
          <div className="field">
            <span className="lbl">Depth: {depths[depth].hint}</span>
            <div className="seg">
              {Object.entries(depths).map(([k, d]) => (
                <button key={k} className={depth === k ? "on" : ""} onClick={() => { setDepth(k); play("tap"); }}>{d.label}</button>
              ))}
            </div>
          </div>
          <p className="lbl" style={{ margin: 0 }}>That's all Compass needs. It drafts the syllabus and suggests a reading list for you.</p>
          <details className="module">
            <summary>
              <span className="mnum">▤</span>
              <b className="grow">Build it around my own books</b>
              <span className="lbl">optional{picked.size ? ` · ${picked.size} chosen` : ""}</span>
            </summary>
            <div className="pad">
              <div className="field">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span className="lbl">Your books{picked.size ? `: ${picked.size} chosen` : ""}</span>
                  {sources.length > 1 && (
                    <button
                      className={`chip ${picked.size === sources.length ? "on" : ""}`}
                      onClick={() => { setPicked(picked.size === sources.length ? new Set() : new Set(sources.map((x) => x.rel))); play("tap"); }}
                    >
                      {picked.size === sources.length ? "Clear" : "Choose all"}
                    </button>
                  )}
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  {sources.map((x) => {
                    const on = picked.has(x.rel);
                    return (
                      <button
                        key={x.rel}
                        className={`sess ${on ? "today" : ""}`}
                        style={{ textAlign: "left", cursor: "pointer", font: "inherit" }}
                        aria-pressed={on}
                        onClick={() => { setPicked((p) => { const n = new Set(p); if (n.has(x.rel)) n.delete(x.rel); else n.add(x.rel); return n; }); play("tap"); }}
                      >
                        <i style={{ background: on ? "var(--blue)" : "var(--line)" }} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <b style={{ display: "block" }}>{x.title}</b>
                          <span className="lbl">{x.author || "Unknown author"}</span>
                        </div>
                        <span className="pill">{x.kind.toUpperCase()}</span>
                      </button>
                    );
                  })}
                  {!sources.length && <p className="lbl" style={{ margin: 0 }}>No books needed. Compass suggests a reading list either way. If you own books you want the course built around, add them here.</p>}
                </div>
                <label className="drop" style={{ cursor: "pointer", padding: 12 }}>
                  <input type="file" multiple accept=".pdf,.epub,application/pdf,application/epub+zip" hidden onChange={(e) => e.target.files && upload(e.target.files)} />
                  Add a book (PDF or EPUB)
                </label>
                <details className="module">
                  <summary>
                    <span className="mnum">⇣</span>
                    <b className="grow">Bring in books from GitHub</b>
                  </summary>
                  <div className="pad">
                    <ImportPanel defaultRepo={booksRepo} showNext={false} />
                  </div>
                </details>
              </div>
            </div>
          </details>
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
