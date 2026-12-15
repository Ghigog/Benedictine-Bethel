/* Geometry of the pause book (see components/BookIcon). */

const A = [6, 30];
const B = [34, 20];
const W = [24, 9];
const L = Math.hypot(W[0], W[1]);

/** The cover's corners at t (0 open, 1 closed). */
export function coverCorners(t: number): number[][] {
  const th = Math.PI * (1 - t);
  const dx = W[0] * Math.cos(th);
  const dy = W[1] * Math.cos(th) - L * 0.9 * Math.sin(th);
  return [A, B, [B[0] + dx, B[1] + dy], [A[0] + dx, A[1] + dy]];
}

/** The cover's corners at t as SVG points. */
export function coverPoints(t: number): string {
  return coverCorners(t).map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(" ");
}

/** The corners of the parts that never move: the page block and its base. */
const BASE = [[6, 30], [6, 36], [30, 46], [58, 35], [58, 29], [34, 20]];

/** Frame size in drawing units: every pose of the book fits inside it. */
export const FRAME = { w: 88, h: 56 };

/** The viewBox at t, centred on the book as it stands at that moment, so the book stays
    in the middle of its frame all through the swing, open, closed and between. */
export function frameBox(t: number): string {
  const pts = [...BASE, ...coverCorners(t)];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return `${+(cx - FRAME.w / 2).toFixed(2)} ${+(cy - FRAME.h / 2).toFixed(2)} ${FRAME.w} ${FRAME.h}`;
}

/** Cubic ease in-out. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
