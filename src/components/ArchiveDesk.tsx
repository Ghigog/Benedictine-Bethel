"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";

type Src = { name: string; course: string; rel: string; size: number; kind: string; added: string; title: string; author: string | null };

const KIND: Record<string, { label: string; color: string }> = {
  pdf: { label: "PDF", color: "#E07A5F" },
  epub: { label: "EPUB", color: "#8A7BDB" },
  other: { label: "BOOK", color: "#8C949A" },
};

function size(n: number) {
  return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
}

export function ArchiveDesk({ sources, drawers, colors }: { sources: Src[]; drawers: string[]; colors: Record<string, string> }) {
  const router = useRouter();
  const [open, setOpen] = useState<string>(drawers[0] || "Unsorted");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  async function upload(files: FileList | File[]) {
    const list = [...files];
    if (!list.length) return;
    setBusy(true);
    setErr(null);
    const f = new FormData();
    f.set("course", open);
    list.forEach((x) => f.append("files", x));
    try {
      const r = await api<{ saved: Src[] }>("/api/sources", "POST", f);
      setFresh(new Set(r.saved.map((s) => s.rel)));
      play("clunk");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const mine = sources.filter((s) => s.course === open);

  return (
    <div className="stack">
      <div className="tabs seg" style={{ gridAutoColumns: "max-content" }} role="tablist">
        {drawers.map((d) => (
          <button key={d} role="tab" aria-selected={open === d} className={open === d ? "on" : ""} style={{ padding: "0 14px" }} onClick={() => { setOpen(d); play("draw"); }}>
            {colors[d] && <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: colors[d], marginRight: 6 }} />}
            {d} <span className="muted">{sources.filter((s) => s.course === d).length}</span>
          </button>
        ))}
      </div>

      <label
        className={`drop ${over ? "over" : ""}`}
        style={{ cursor: "pointer" }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
      >
        <input type="file" multiple accept=".pdf,.epub,application/pdf,application/epub+zip" hidden onChange={(e) => e.target.files && upload(e.target.files)} />
        {busy ? "Filing…" : <>Drop books here (PDF or EPUB), or <b style={{ color: "var(--blue)" }}>choose files</b>. They go in the <b>{open}</b> drawer.</>}
      </label>
      {err && <div className="note err">{err}</div>}

      <div className="stack" style={{ gap: 8 }}>
        {mine.map((s) => (
          <div key={s.rel} className={`file ${fresh.has(s.rel) ? "new" : ""}`}>
            <div className="ft" style={{ background: KIND[s.kind]?.color || KIND.other.color }}>{KIND[s.kind]?.label || "FILE"}</div>
            <div className="grow" style={{ minWidth: 0 }}>
              <a href={`/api/file?path=${encodeURIComponent(s.rel)}`} target="_blank" rel="noreferrer" style={{ fontWeight: 700, wordBreak: "break-word" }}>{s.title}</a>
              <div className="lbl">{s.author || "Unknown author"} · {size(s.size)}</div>
            </div>
            <select
              className="input"
              style={{ height: 36, width: "auto", maxWidth: 130, fontSize: 13 }}
              value={s.course}
              aria-label="Move to drawer"
              onChange={async (e) => {
                await api("/api/sources", "PATCH", { rel: s.rel, course: e.target.value });
                play("draw");
                router.refresh();
              }}
            >
              {drawers.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button
              className="btn small alt grey"
              aria-label={`Remove ${s.title}`}
              onClick={async () => {
                if (!window.confirm(`Remove ${s.title} from the archive?`)) return;
                await api("/api/sources", "DELETE", { rel: s.rel });
                router.refresh();
              }}
            >
              ✕
            </button>
          </div>
        ))}
        {!mine.length && <p className="lbl" style={{ textAlign: "center" }}>This drawer is empty.</p>}
      </div>

      <div className="panel pad stack">
        <b>Take everything with you</b>
        <p className="lbl" style={{ margin: 0 }}>Download your whole university as a folder of Markdown files. It opens in Obsidian or any editor.</p>
        <a className="btn alt" href="/api/export" download>Export vault (.zip)</a>
      </div>
    </div>
  );
}
