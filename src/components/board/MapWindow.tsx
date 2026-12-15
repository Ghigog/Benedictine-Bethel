"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Section } from "@/lib/board/spec";
import { unproject, worldSize, toWorld, fromWorld, type View } from "@/lib/board/geo";
import { addPin, type Api, type El, getState, mapArea, marksOf, showView } from "./scene";
import type { MapMode } from "./Guide";

/* The live map behind a map section. The whiteboard is transparent over the section's window and a MapLibre
   map sits underneath, moved every frame to match where the board has been scrolled and zoomed. In "move"
   mode a sheet over the window takes the drags and the wheel, and moves the map (and the marks) instead. */

export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
export const MAP_CREDIT = "OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors";
const PLAIN: StyleSpecification = { version: 8, sources: {}, layers: [{ id: "paper", type: "background", paint: { "background-color": "#f2efe9" } }] };
// what a Bronze Age founder would not have found on the ground
const MODERN = /^(transportation|transportation_name|building|aeroway|aerodrome_label|poi|housenumber|place|boundary|park)$/;
export const Z_MIN = 0.5;
export const Z_MAX = 17;

let stylePromise: Promise<{ style: StyleSpecification; live: boolean }> | null = null;
/** The map's style, fetched once. If the tiles cannot be reached the map is plain paper and the board still works. */
export function loadStyle(): Promise<{ style: StyleSpecification; live: boolean }> {
  stylePromise ||= fetch(MAP_STYLE)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((style: StyleSpecification) => ({ style, live: true }))
    .catch(() => ({ style: PLAIN, live: false }));
  return stylePromise;
}

function quiet(style: StyleSpecification, modern: boolean): StyleSpecification {
  if (modern) return style;
  return { ...style, layers: style.layers.filter((l) => !MODERN.test((l as { "source-layer"?: string })["source-layer"] || "")) };
}

/** A picture of the map for a view, the size of the section's window, for downloads and the Examiner. Null if it cannot be made. */
export async function mapPicture(view: View, width: number, height: number, modern: boolean, scale: number): Promise<HTMLCanvasElement | null> {
  const { style, live } = await loadStyle();
  if (!live) return null;
  const maplibre = (await import("maplibre-gl")).default;
  const div = document.createElement("div");
  div.style.cssText = `position:fixed;left:-99999px;top:0;width:${width}px;height:${height}px`;
  document.body.appendChild(div);
  try {
    const map = new maplibre.Map({ container: div, style: quiet(style, modern), center: [view.lon, view.lat], zoom: view.z, interactive: false, attributionControl: false, pixelRatio: scale, canvasContextAttributes: { preserveDrawingBuffer: true }, fadeDuration: 0 });
    await new Promise<void>((done) => {
      const t = setTimeout(done, 9000);
      map.once("idle", () => { clearTimeout(t); done(); });
    });
    const copy = document.createElement("canvas");
    copy.width = map.getCanvas().width;
    copy.height = map.getCanvas().height;
    copy.getContext("2d")!.drawImage(map.getCanvas(), 0, 0);
    map.remove();
    return copy;
  } catch {
    return null;
  } finally {
    div.remove();
  }
}

export function MapWindow({ api, section, host, mode, setMode }: { api: Api; section: Section; host: React.RefObject<HTMLDivElement | null>; mode: MapMode; setMode: (m: MapMode) => void }) {
  const under = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [liveTiles, setLiveTiles] = useState(true);
  const [modern, setModern] = useState(false);
  const base = useRef<StyleSpecification | null>(null);
  const my = mode?.sid === section.id ? mode.mode : null;

  useEffect(() => {
    let gone = false;
    let raf = 0;
    let last = "";
    void (async () => {
      const [{ default: maplibre }, loaded] = await Promise.all([import("maplibre-gl"), loadStyle()]);
      if (gone || !under.current) return;
      base.current = loaded.style;
      setLiveTiles(loaded.live);
      const v = getState(api, section.id).view || { lon: section.lon, lat: section.lat, z: 5 };
      map.current = new maplibre.Map({ container: under.current, style: quiet(loaded.style, false), center: [v.lon, v.lat], zoom: v.z, interactive: false, attributionControl: false, minZoom: -2, maxZoom: 22, renderWorldCopies: true, fadeDuration: 0 });
      const frame = () => {
        raf = requestAnimationFrame(frame);
        const area = mapArea(api, section.id);
        const view = getState(api, section.id).view;
        const box = host.current;
        const m = map.current;
        if (!area || !view || !box || !m || !under.current || !sheet.current) return;
        const a = api.getAppState();
        const zoom = a.zoom.value;
        // the window on screen, cut to what is visible
        const l = Math.max(0, (area.x + a.scrollX) * zoom);
        const t = Math.max(0, (area.y + a.scrollY) * zoom);
        const r = Math.min(box.clientWidth, (area.x + area.width + a.scrollX) * zoom);
        const b = Math.min(box.clientHeight, (area.y + area.height + a.scrollY) * zoom);
        const mz = view.z + Math.log2(zoom);
        const shown = r - l > 4 && b - t > 4 && mz >= -2;
        const key = shown ? [l, t, r, b, zoom, view.lon, view.lat, view.z].map((n) => n.toFixed(3)).join() : "hidden";
        if (key === last) return;
        const resized = last.split(",").slice(0, 4).join() !== key.split(",").slice(0, 4).join();
        last = key;
        for (const el of [under.current, sheet.current]) {
          el.style.display = shown ? "block" : "none";
          if (shown) Object.assign(el.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
        }
        if (!shown) return;
        if (resized) m.resize();
        const c = unproject(view, area, (l + r) / 2 / zoom - a.scrollX, (t + b) / 2 / zoom - a.scrollY);
        m.jumpTo({ center: [c.lon, c.lat], zoom: mz });
      };
      raf = requestAnimationFrame(frame);
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, section.id]);

  useEffect(() => {
    if (map.current && base.current) map.current.setStyle(quiet(base.current, modern));
  }, [modern]);

  // "move" and "pin": the sheet over the window takes the pointer
  const drag = useRef<{ x: number; y: number; view: View; marks: Map<string, El>; moved: boolean } | null>(null);
  const scenePoint = (e: { clientX: number; clientY: number }) => {
    const a = api.getAppState();
    const box = host.current!.getBoundingClientRect();
    return { x: (e.clientX - box.left) / a.zoom.value - a.scrollX, y: (e.clientY - box.top) / a.zoom.value - a.scrollY };
  };
  function down(e: React.PointerEvent) {
    const view = getState(api, section.id).view;
    if (!my || !view) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, view, marks: marksOf(api, section.id), moved: false };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || my !== "move") return;
    const zoom = api.getAppState().zoom.value;
    const size = worldSize(d.view.z);
    const c = toWorld(d.view.lon, d.view.lat);
    const to = fromWorld(c.x - (e.clientX - d.x) / zoom / size, c.y - (e.clientY - d.y) / zoom / size);
    d.moved = true;
    showView(api, section.id, d.view, d.marks, { ...to, z: d.view.z }, false);
  }
  function up(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (my === "pin") {
      const area = mapArea(api, section.id);
      const p = scenePoint(e);
      if (area) {
        const at = unproject(d.view, area, p.x, p.y);
        addPin(api, section, at.lon, at.lat);
      }
      setMode(null);
    } else if (d.moved) {
      const now = getState(api, section.id).view!;
      showView(api, section.id, d.view, d.marks, now, true);
    }
  }
  function wheel(e: React.WheelEvent) {
    const view = getState(api, section.id).view;
    const area = mapArea(api, section.id);
    if (my !== "move" || !view || !area) return;
    const z = Math.max(Z_MIN, Math.min(Z_MAX, view.z - e.deltaY * 0.0025));
    // keep the place under the pointer where it is
    const p = scenePoint(e);
    const place = unproject(view, area, p.x, p.y);
    const under = toWorld(place.lon, place.lat);
    const size = worldSize(z);
    const c = fromWorld(under.x - (p.x - area.x - area.width / 2) / size, under.y - (p.y - area.y - area.height / 2) / size);
    showView(api, section.id, view, marksOf(api, section.id), { ...c, z }, false);
  }

  return (
    <>
      <div ref={under} className="map-under" data-map={section.id} />
      <div ref={sheet} className={`map-sheet ${my || ""}`} data-map-sheet={section.id}>
        <div className="map-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onWheel={wheel} />
        <div className="map-tools">
          <label title="Show today's towns, roads and borders"><input type="checkbox" checked={modern} onChange={(e) => setModern(e.target.checked)} /> Modern places</label>
        </div>
        {!liveTiles && <div className="map-note">The map could not be loaded, so this window is plain paper for now. Your marks are safe and still sit on the right ground.</div>}
        <div className="map-credit">{liveTiles ? MAP_CREDIT : ""}</div>
      </div>
    </>
  );
}
