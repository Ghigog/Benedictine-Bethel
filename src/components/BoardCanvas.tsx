"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Excalidraw, exportToBlob, exportToSvg, getSceneVersion, serializeAsJSON } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { BoardProps } from "./Board";

type Api = Parameters<NonNullable<React.ComponentProps<typeof Excalidraw>["excalidrawAPI"]>>[0];
type Initial = NonNullable<React.ComponentProps<typeof Excalidraw>["initialData"]>;
type Saved = "saved" | "unsaved" | "saving" | "failed";

const SAVE_AFTER_MS = 1500;

export default function BoardCanvas({ lessonId, title, kicker, fileName }: BoardProps) {
  const url = `/api/board/${lessonId}`;
  const [initial, setInitial] = useState<Initial | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved>("saved");
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const api = useRef<Api | null>(null);
  // what the server holds, as a fingerprint of the scene; a change that leaves it alone is not saved again
  const kept = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    // Excalidraw fetches its fonts from here: Bethel's own copy (see scripts/copy-excalidraw-fonts.mjs)
    (window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw/";
    let gone = false;
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`The board could not be opened (${r.status}).`);
        return r.json();
      })
      .then((scene) => {
        if (gone) return;
        // the saved view is restored, but never a half-finished gesture or someone's open menu
        const { viewBackgroundColor, gridSize, gridStep, gridModeEnabled, scrollX, scrollY, zoom } = scene.appState || {};
        const appState = Object.fromEntries(Object.entries({ viewBackgroundColor, gridSize, gridStep, gridModeEnabled, scrollX, scrollY, zoom }).filter(([, v]) => v !== undefined));
        setInitial({ elements: scene.elements || [], appState, files: scene.files || {}, scrollToContent: scrollX === undefined });
      })
      .catch((e) => !gone && setLoadErr((e as Error).message));
    return () => {
      gone = true;
    };
  }, [url]);

  const print = useCallback(() => {
    const a = api.current;
    if (!a) return null;
    const s = a.getAppState();
    return `${getSceneVersion(a.getSceneElementsIncludingDeleted())}:${Object.keys(a.getFiles()).length}:${s.viewBackgroundColor}`;
  }, []);

  const save = useCallback(
    async (leaving = false) => {
      const a = api.current;
      if (!a || busy.current) return;
      const now = print();
      if (now === kept.current) return setSaved("saved");
      busy.current = true;
      setSaved("saving");
      try {
        const body = serializeAsJSON(a.getSceneElements(), a.getAppState(), a.getFiles(), "local");
        // keepalive lets a small save finish while the page closes; a large one is refused by the browser, so only then
        const r = await fetch(url, { method: "PUT", body, headers: { "Content-Type": "application/json" }, keepalive: leaving && body.length < 60000 });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || `The board could not be saved (${r.status}).`);
        kept.current = now;
        setSaveErr(null);
        setSaved(print() === now ? "saved" : "unsaved");
      } catch (e) {
        setSaveErr((e as Error).message);
        setSaved("failed");
      } finally {
        busy.current = false;
      }
      // drawn on while that save was in flight: go again
      if (print() !== kept.current && !leaving) queue();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [print, url],
  );

  const queue = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }, [save]);

  const onChange = useCallback(() => {
    if (kept.current === null) {
      // the first call is Excalidraw settling the scene it was given
      kept.current = print();
      return;
    }
    if (print() === kept.current) return;
    setSaved((s) => (s === "saving" ? s : "unsaved"));
    queue();
  }, [print, queue]);

  useEffect(() => {
    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      void save(true);
    };
    const hide = () => document.visibilityState === "hidden" && flush();
    const warn = (e: BeforeUnloadEvent) => {
      if (kept.current !== null && print() !== kept.current) e.preventDefault();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", warn);
      flush();
    };
  }, [save, print]);

  function download(blob: Blob, ext: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${fileName}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async function picture(kind: "png" | "svg") {
    const a = api.current;
    if (!a) return;
    const scene = { elements: a.getSceneElements(), appState: { ...a.getAppState(), exportBackground: true, exportWithDarkMode: false }, files: a.getFiles() };
    if (kind === "png") download(await exportToBlob({ ...scene, mimeType: "image/png", exportPadding: 24 }), "png");
    else download(new Blob([(await exportToSvg({ ...scene, exportPadding: 24 })).outerHTML], { type: "image/svg+xml" }), "svg");
  }

  async function file() {
    if (timer.current) clearTimeout(timer.current);
    await save();
    window.location.href = `${url}?download=1`;
  }

  const status = { saved: "Saved", unsaved: "Not saved yet", saving: "Saving…", failed: "Not saved" }[saved];

  return (
    <>
      <header className="board-bar">
        <Link className="btn small alt" href={`/lesson/${lessonId}`}>‹ Lesson</Link>
        <div className="grow board-name">
          <div className="kicker">{kicker}</div>
          <b>{title}</b>
        </div>
        <span className={`lbl board-status ${saved}`} aria-live="polite" title={saveErr || undefined}>{status}</span>
        {saved === "failed" && <button className="btn small" onClick={() => void save()}>Try again</button>}
        <span className="lbl board-dl">Download</span>
        <button className="btn small alt" disabled={!initial} onClick={() => void picture("png")}>PNG</button>
        <button className="btn small alt" disabled={!initial} onClick={() => void picture("svg")}>SVG</button>
        <button className="btn small alt" disabled={!initial} onClick={() => void file()} title="Opens in Excalidraw, and in Obsidian with the Excalidraw plugin">.excalidraw</button>
      </header>
      {saveErr && <div className="note err board-err">{saveErr} Your drawing is still here; keep this page open and try again.</div>}
      <div className="board-canvas">
        {loadErr ? (
          <div className="note err" style={{ margin: 16 }}>{loadErr} Nothing has been changed. Reload to try again.</div>
        ) : initial ? (
          <Excalidraw
            excalidrawAPI={(a) => (api.current = a)}
            initialData={initial}
            onChange={onChange}
            name={fileName}
            UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: false, saveAsImage: false } }}
          />
        ) : (
          <div className="board-wait">Laying out the board…</div>
        )}
      </div>
    </>
  );
}
