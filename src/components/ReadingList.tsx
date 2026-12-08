"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";

type Ref = { index: number; html: string; state: "open" | "read" | "aside"; kept: string[] };

/** A module's References as slow reading: read one, keep one sentence, or set aside what you cannot get. */
export function ReadingList({ slug, module, refs, prompt }: { slug: string; module: number; refs: Ref[]; prompt: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(refs.find((r) => r.state === "open")?.index ?? null);
  const [sentence, setSentence] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function mark(index: number, state: Ref["state"]) {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/reading", "POST", { slug, module, index, state, sentence: state === "read" ? sentence : "" });
      play(state === "read" ? "stamp" : "tap");
      setSentence("");
      setOpen(null);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {refs.map((r) => (
        <div key={r.index} className={`panel pad stack ${r.state === "aside" ? "ref-aside" : ""}`} style={{ gap: 8 }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
            <span className={`stn ${r.state === "read" ? "done" : ""}`} style={{ width: 22, height: 22, fontSize: 11, flex: "none" }}>{r.state === "read" ? "✓" : r.state === "aside" ? "–" : r.index + 1}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div dangerouslySetInnerHTML={{ __html: r.html }} />
              {r.kept.map((k, i) => (
                <div key={i} className="ora" style={{ textAlign: "left", marginTop: 4 }}>“{k}”</div>
              ))}
              {r.state === "aside" && <div className="lbl">Set aside. Nothing is lost by it.</div>}
            </div>
            <span className="pill">{r.state === "read" ? "Read" : r.state === "aside" ? "Set aside" : "To read"}</span>
          </div>
          {r.state === "open" && open === r.index && (
            <>
              <label className="field">
                <span className="lbl">{prompt} Optional.</span>
                <textarea className="textarea" rows={2} value={sentence} onChange={(e) => setSentence(e.target.value)} maxLength={600} placeholder="In the author's words or yours." />
              </label>
              <div className="row2">
                <button className="btn" disabled={busy} onClick={() => mark(r.index, "read")}>I've read it</button>
                <button className="btn alt grey" disabled={busy} onClick={() => mark(r.index, "aside")}>I can't get this one</button>
              </div>
            </>
          )}
          {r.state === "open" && open !== r.index && <button className="btn small alt" onClick={() => { setOpen(r.index); setSentence(""); }}>Read this one</button>}
          {r.state !== "open" && <button className="btn small alt grey" disabled={busy} onClick={() => mark(r.index, "open")}>{r.state === "aside" ? "I have it now" : "Not read after all"}</button>}
        </div>
      ))}
      {err && <div className="note err">{err}</div>}
    </div>
  );
}
