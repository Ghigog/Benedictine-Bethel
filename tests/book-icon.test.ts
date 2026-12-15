import { describe, expect, it } from "vitest";
import { coverPoints } from "@/lib/book";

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
