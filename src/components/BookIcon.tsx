"use client";
import { useEffect, useRef, useState } from "react";
import { coverPoints, ease, frameBox } from "@/lib/book";

/* A book seen from above at an angle, open or closed. The spine runs along the back edge:
   to close, the cover rises from behind and swings forward over the page. */

const TEXT = [
  [20.6, 31, 32.6, 35.5],
  [25.6, 29.2, 37.6, 33.7],
  [30.6, 27.4, 42.6, 31.9],
  [35.7, 25.6, 47.7, 30.1],
];

/** The book icon. Changing `closed` plays the opening or closing animation; the first render
    shows the state as it is. Strokes use currentColor; `fill` paints the page and cover. */
export function BookIcon({
  closed,
  width = 88,
  duration = 1100,
  fill = "var(--surface)",
  muted = "var(--mut)",
  weight = 1,
  onDone,
}: {
  closed: boolean;
  width?: number;
  duration?: number;
  fill?: string;
  muted?: string;
  weight?: number;
  onDone?: () => void;
}) {
  const [t, setT] = useState(closed ? 1 : 0);
  const tRef = useRef(t);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const to = closed ? 1 : 0;
    const from = tRef.current;
    if (from === to) return;
    const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      tRef.current = to;
      setT(to);
      done.current?.();
      return;
    }
    // a reversal mid-swing takes only the share of the time it has left to travel
    const span = Math.abs(to - from) * duration;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / span);
      const v = from + (to - from) * ease(k);
      tRef.current = v;
      setT(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else done.current?.();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [closed, duration]);

  const sw = (n: number) => n * weight;
  return (
    <svg
      width={width}
      height={(width * 56) / 88}
      viewBox={frameBox(t)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={sw(2)}
      aria-hidden="true"
      className="book-icon"
      data-state={t === 1 ? "closed" : t === 0 ? "open" : "moving"}
    >
      <polyline points="6,30 6,36 30,46 58,35 58,29" />
      <line x1="30" y1="39" x2="30" y2="46" />
      <line x1="34" y1="41.5" x2="55" y2="33.5" strokeWidth={sw(1.2)} />
      <line x1="9" y1="33.5" x2="27" y2="40.5" strokeWidth={sw(1.2)} />
      <polygon points="6,30 34,20 58,29 30,39" fill={fill} strokeWidth={sw(1.5)} />
      {TEXT.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={muted} strokeWidth={sw(1)} />
      ))}
      <polygon points={coverPoints(t)} fill={fill} />
    </svg>
  );
}
