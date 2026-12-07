import { describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { friendlyError } from "@/lib/server/claude";

const err = (status: number, type: string, message: string, extra: object = {}, headers: Record<string, string> = {}) =>
  Anthropic.APIError.generate(status, { type: "error", error: { type, message, ...extra } }, message, new Headers(headers));

describe("friendlyError", () => {
  it("keeps Anthropic's words and the wait time on a rate limit", () => {
    const m = friendlyError(err(429, "rate_limit_error", "Number of output tokens exceeds limit", {}, { "retry-after": "30" }));
    expect(m).toContain("rate limit");
    expect(m).toContain("30 seconds");
    expect(m).toContain("Number of output tokens exceeds limit");
  });
  it("names the monthly spend limit", () => {
    expect(friendlyError(err(429, "rate_limit_error", "usage limits", { details: { error_code: "enforced_spend_limit_reached" } }))).toContain("monthly spend limit");
  });
  it("names low credit", () => {
    expect(friendlyError(err(400, "invalid_request_error", "Your credit balance is too low"))).toContain("out of credit");
  });
  it("blames Anthropic for overload", () => {
    expect(friendlyError(err(529, "overloaded_error", "Overloaded"))).toContain("overloaded");
  });
});
