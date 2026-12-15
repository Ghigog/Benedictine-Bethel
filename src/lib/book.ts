/* Geometry of the pause book (see components/BookIcon). */

const A = [6, 30];
const B = [34, 20];
const W = [24, 9];
const L = Math.hypot(W[0], W[1]);

/** The cover's corners at t (0 open, 1 closed). */
export function coverPoints(t: number): string {
  const th = Math.PI * (1 - t);
  const dx = W[0] * Math.cos(th);
  const dy = W[1] * Math.cos(th) - L * 0.9 * Math.sin(th);
  const pts = [A, B, [B[0] + dx, B[1] + dy], [A[0] + dx, A[1] + dy]];
  return pts.map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(" ");
}

/** Cubic ease in-out. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
