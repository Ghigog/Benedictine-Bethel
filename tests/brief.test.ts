import { describe, expect, it } from "vitest";
import { listify, splitChallenge } from "@/lib/brief";

describe("module brief", () => {
  it("splits title, steps and pass mark", () => {
    const c = splitChallenge('**The Twelve-Key Gauntlet.** Choose a melody. Then: 1. Work it out. 2. Play it in all keys. You pass when you can record it.');
    expect(c.title).toBe("The Twelve-Key Gauntlet");
    expect(c.pass).toBe("You pass when you can record it.");
    expect(listify(c.body)).toBe("Choose a melody. Then:\n\n1. Work it out.\n2. Play it in all keys.");
  });
  it("leaves prose without a list alone", () => {
    expect(listify("A ratio of 1.5 is close.")).toBe("A ratio of 1.5 is close.");
  });
});
