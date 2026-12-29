import { describe, expect, it } from "vitest";
import { ReviewInput } from "../server/review-input";
import { reviewFits } from "../sync/review-limits";

const finding = (over: Record<string, unknown> = {}) => ({
  fp: "a1", severity: "major", class: null, text: "Saves twice.", file: null, firstRound: 1, lastRound: 1, state: "open", resolvedRound: null, ...over,
});
const review = (over: Record<string, unknown> = {}) => ({ scope: "change", coveredBy: null, rounds: 1, findings: [finding()], ...over });

describe("209 the reader's limits and the server's agree", () => {
  it.each([
    ["a plain review", review()],
    ["an fp at the limit", review({ findings: [finding({ fp: "f".repeat(80) })] })],
    ["an fp over the limit", review({ findings: [finding({ fp: "f".repeat(81) })] })],
    ["a class of 40 emoji", review({ findings: [finding({ class: "😀".repeat(40) })] })],
    ["a class of 41 emoji", review({ findings: [finding({ class: "😀".repeat(41) })] })],
    ["a file of 500 emoji", review({ findings: [finding({ file: "😀".repeat(500) })] })],
    ["a file of 501 characters", review({ findings: [finding({ file: "a".repeat(501) })] })],
    ["a severity outside the three", review({ findings: [finding({ severity: "critical" })] })],
    ["an empty fp", review({ findings: [finding({ fp: "" })] })],
    ["too many rounds", review({ rounds: 10_001 })],
    ["1000 findings", review({ findings: Array.from({ length: 1000 }, (_, i) => finding({ fp: `f${i}` })) })],
    ["1001 findings", review({ findings: Array.from({ length: 1001 }, (_, i) => finding({ fp: `f${i}` })) })],
  ])("AC4 %s", (_, input) => {
    expect(reviewFits(input as never)).toBe(ReviewInput.safeParse(input).success);
  });
});
