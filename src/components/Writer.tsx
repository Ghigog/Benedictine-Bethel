"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { renderMarkdown } from "@/lib/markdown";
import { continueBlock, prefixLines, wordCount, wrap, type Edit } from "@/lib/compose";

/** A roomy Markdown writing desk for long answers: headings, lists, quotes, bold and italic,
    a preview, a full-page mode, and a draft kept on this device until it is sent. */
export function Writer({
  value,
  onChange,
  placeholder,
  label,
  minHeight = "45vh",
  disabled = false,
  draftKey,
  onSubmit,
  boxRef,
  footer,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
  minHeight?: string;
  disabled?: boolean;
  /** keep an unsent draft in this browser under this key */
  draftKey?: string;
  /** Ctrl or ⌘ + Enter */
  onSubmit?: () => void;
  boxRef?: React.RefObject<HTMLTextAreaElement | null>;
  footer?: React.ReactNode;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const ta = boxRef || own;
  const [preview, setPreview] = useState(false);
  const [full, setFull] = useState(false);
  const restored = useRef(false);
  const sel = useRef<[number, number] | null>(null);

  // bring back an unsent draft once, then keep it as it changes
  useEffect(() => {
    if (!draftKey || restored.current) return;
    restored.current = true;
    try {
      const saved = localStorage.getItem(`draft:${draftKey}`);
      if (saved && !value) onChange(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);
  useEffect(() => {
    if (!draftKey || !restored.current) return;
    try {
      if (value) localStorage.setItem(`draft:${draftKey}`, value);
      else localStorage.removeItem(`draft:${draftKey}`);
    } catch {}
  }, [draftKey, value]);

  // put the caret back where an edit left it, as soon as the new text is on the page
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el || !sel.current) return;
    const [a, b] = sel.current;
    sel.current = null;
    el.focus();
    el.setSelectionRange(a, b);
  }, [value, ta]);

  // grow with the writing, so the page scrolls instead of a little box
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el || preview || full) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value, preview, full, ta]);

  const mounted = useRef(false);
  useEffect(() => {
    const el = ta.current;
    if (!mounted.current) mounted.current = true;
    else if (el && !preview) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  function apply(fn: (t: string, s: number, e: number) => Edit | null) {
    const el = ta.current;
    if (!el || disabled) return false;
    const r = fn(value, el.selectionStart, el.selectionEnd);
    if (!r) return false;
    sel.current = [r.start, r.end];
    onChange(r.text);
    return true;
  }

  const tools: { k: string; title: string; label: React.ReactNode; run: () => void }[] = [
    { k: "h2", title: "Heading", label: <b>H</b>, run: () => apply((t, s, e) => prefixLines(t, s, e, "## ")) },
    { k: "h3", title: "Subheading", label: <b style={{ fontSize: 12 }}>H3</b>, run: () => apply((t, s, e) => prefixLines(t, s, e, "### ")) },
    { k: "b", title: "Bold (Ctrl+B)", label: <b>B</b>, run: () => apply((t, s, e) => wrap(t, s, e, "**", "bold")) },
    { k: "i", title: "Italic (Ctrl+I)", label: <i style={{ fontFamily: "Georgia, serif" }}>I</i>, run: () => apply((t, s, e) => wrap(t, s, e, "*", "italic")) },
    { k: "ul", title: "Bulleted list", label: "•", run: () => apply((t, s, e) => prefixLines(t, s, e, "- ")) },
    { k: "ol", title: "Numbered list", label: "1.", run: () => apply((t, s, e) => prefixLines(t, s, e, "1. ")) },
    { k: "q", title: "Quote", label: "❝", run: () => apply((t, s, e) => prefixLines(t, s, e, "> ")) },
    { k: "c", title: "Code", label: <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{"</>"}</span>, run: () => apply((t, s, e) => wrap(t, s, e, "`", "code")) },
  ];

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const mod = e.metaKey || e.ctrlKey;
    if (e.key === "Enter" && mod) {
      e.preventDefault();
      if (onSubmit) {
        setFull(false);
        onSubmit();
      }
      return;
    }
    if (mod && (e.key === "b" || e.key === "i")) {
      e.preventDefault();
      apply((t, s, x) => wrap(t, s, x, e.key === "b" ? "**" : "*", e.key === "b" ? "bold" : "italic"));
      return;
    }
    if (e.key === "Escape" && full) {
      e.preventDefault();
      setFull(false);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      if (apply(continueBlock)) e.preventDefault();
    }
  }

  const words = wordCount(value);

  const desk = (
    <div className={`writer ${full ? "full" : ""}`} role="group" aria-label={label}>
      <div className="writer-bar">
        <div className="writer-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!preview} className={!preview ? "on" : ""} onClick={() => setPreview(false)}>Write</button>
          <button type="button" role="tab" aria-selected={preview} className={preview ? "on" : ""} onClick={() => setPreview(true)}>Preview</button>
        </div>
        {!preview && (
          <div className="writer-tools">
            {tools.map((t) => (
              <button key={t.k} type="button" title={t.title} aria-label={t.title} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={t.run}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <span className="grow" />
        <button type="button" className="writer-full" onClick={() => setFull((f) => !f)} title={full ? "Back to the page (Esc)" : "Write on the whole page"} aria-label={full ? "Back to the page" : "Write on the whole page"}>
          {full ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          )}
        </button>
      </div>
      {preview ? (
        <div className="writer-preview prose" style={{ minHeight: full ? undefined : minHeight }} dangerouslySetInnerHTML={{ __html: value.trim() ? renderMarkdown(value) : `<p class="lbl">Nothing written yet.</p>` }} />
      ) : (
        <textarea
          ref={ta}
          className="writer-area"
          style={{ minHeight: full ? undefined : minHeight }}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label={label}
          spellCheck
        />
      )}
      <div className="writer-foot">
        <span className="lbl">
          {words ? `${words} word${words === 1 ? "" : "s"}` : "Markdown works: # heading, **bold**, - list"}
          {onSubmit ? " · Ctrl or ⌘ + Enter sends" : ""}
        </span>
        {footer}
      </div>
    </div>
  );
  // the whole page means the whole window, above the rail and the corner buttons
  if (full && typeof document !== "undefined") {
    return (
      <>
        <div className="writer writer-away lbl" style={{ minHeight }}>Writing on the whole page…</div>
        {createPortal(desk, document.body)}
      </>
    );
  }
  return desk;
}

/** Drop the draft once it has been sent. */
export function clearDraft(key: string) {
  try {
    localStorage.removeItem(`draft:${key}`);
  } catch {}
}
