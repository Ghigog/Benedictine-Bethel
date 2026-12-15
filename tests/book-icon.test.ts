import { describe, expect, it } from "vitest";
import { coverPoints, frameBox } from "@/lib/book";

describe("the pause book's cover", () => {
  it("lies open behind the spine at t=0", () => {
    expect(coverPoints(0)).toBe("6,30 34,20 10,11 -18,21");
  });
  it("lies exactly over the page at t=1", () => {
    expect(coverPoints(1)).toBe("6,30 34,20 58,29 30,39");
  });
  it("stands up from the spine halfway", () => {
    const [, , c] = coverPoints(0.5).split(" ").map((p) => p.split(",").map(Number));
    expect(c[0]).toBeCloseTo(34);
    expect(c[1]).toBeLessThan(0);
  });
});

describe("the pause book's frame", () => {
  const box = (t: number) => frameBox(t).split(" ").map(Number);
  it("centres the closed book", () => {
    // closed: x 6..58, y 20..46, so the middle is (32, 33)
    const [x, y, w, h] = box(1);
    expect(x + w / 2).toBeCloseTo(32);
    expect(y + h / 2).toBeCloseTo(33);
  });
  it("keeps every pose inside the frame and centred", () => {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const [x, y, w, h] = box(t);
      const pts = [[6, 30], [6, 36], [30, 46], [58, 35], [58, 29], [34, 20], ...coverPoints(t).split(" ").map((p) => p.split(",").map(Number))];
      for (const [px, py] of pts) {
        expect(px).toBeGreaterThan(x + 1);
        expect(px).toBeLessThan(x + w - 1);
        expect(py).toBeGreaterThan(y + 1);
        expect(py).toBeLessThan(y + h - 1);
      }
    }
  });
});
