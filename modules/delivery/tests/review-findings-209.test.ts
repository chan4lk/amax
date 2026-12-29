import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFollowUps } from "../sync/follow-ups";
import { shortText } from "../sync/finding-text";
import { findingsOf, reviewLine, type Round } from "../sync/review-findings";
import { readSpecclaw } from "../sync/specclaw";

const found = (fp: string, message = `Problem ${fp}.`) => ({ fp, severity: "major" as const, message, file: "src/a.ts", scenario: "secret scenario" });
const round = (n: number, fps: string[], status = "open"): Round => ({ round: n, status, findings: fps.map((f) => found(f)) });
const ticked = (fp: string, tick: string) => `- ${tick}[major B1] \`src/a.ts:4\` Problem ${fp}. (round 1) <!-- fp:${fp} class:other -->\n`;
const stateOf = (rounds: Round[], followUps: string, fp = "a1") => {
  const f = findingsOf(rounds, readFollowUps(followUps)).findings!.find((x) => x.fp === fp)!;
  return [f.state, f.resolvedRound, f.firstRound, f.lastRound];
};

function repo(files: Record<string, string>, root = mkdtempSync(join(tmpdir(), "amax-209-"))) {
  for (const [path, text] of Object.entries(files)) mkdirSync(join(root, ".specclaw/changes", path, ".."), { recursive: true }), writeFileSync(join(root, ".specclaw/changes", path), text);
  return readSpecclaw(root);
}

describe("209 a change's review files become findings", () => {
  it.each([
    ["ticked, still in the last round", [round(1, ["a1"]), round(2, ["a1"])], ticked("a1", "[x] "), ["resolved", null, 1, 2]],
    ["unticked, gone from the rounds", [round(1, ["a1"]), round(2, [])], ticked("a1", ""), ["open", null, 1, 1]],
    ["unticked with an empty box", [round(1, ["a1"]), round(2, [])], ticked("a1", "[ ] "), ["open", null, 1, 1]],
    ["one of its two lines unticked", [round(1, ["a1"])], ticked("a1", "[x] ") + ticked("a1", ""), ["open", null, 1, 1]],
    ["in the last round", [round(1, ["a1"]), round(2, ["a1"])], "", ["open", null, 1, 2]],
    ["in the last round that ran", [round(1, ["a1"]), round(2, [], "not_run"), round(3, [], "skipped")], "", ["open", null, 1, 1]],
    ["gone, dated by the next round that ran", [round(1, ["a1"]), round(2, [], "not_run"), round(3, [])], "", ["resolved", 3, 1, 1]],
    ["a line with no fingerprint, matched to the round by its text", [round(1, ["a1"]), round(2, [])], "- [major B1] `src/a.ts:7` Problem a1. (round 1)", ["open", null, 1, 1]],
    ["gone, back, gone again", [round(1, ["a1"]), round(2, []), round(3, ["a1"]), round(4, [])], "", ["resolved", 4, 1, 3]],
  ])("AC2 %s", (_, rounds, followUps, want) => {
    expect(stateOf(rounds, followUps)).toEqual(want);
  });

  it("AC2 ten findings over five rounds, seven gone by the last, give seven resolved and three open, each once", () => {
    const { findings } = findingsOf([0, 2, 4, 7, 7].map((gone, i) => round(i + 1, [..."0123456789"].slice(gone))), []);
    expect(findings!.map((f) => f.state)).toEqual([...Array(7).fill("resolved"), ...Array(3).fill("open")]);
  });

  it.each([
    ["once ticked", "- [x] [major B1] `src/b.ts:9` No label on the list."],
    ["on another line, with a status", "- [major B1, open at the cap] `src/b.ts:30` No label on the list. (round 5, open)"],
  ])("AC2 a line with no fingerprint keeps the one made from its text: %s", (_, line) => {
    const fp = (l: string) => findingsOf([], readFollowUps(l)).findings![0].fp;
    expect(fp(line)).toBe(fp("- [major B1] `src/b.ts:9` No label on the list."));
  });

  it("AC4 no review files and rounds that never ran give no findings, never an empty list", () => {
    const records = repo({ "101-none/change.md": "# N\n", "102-never/change.md": "# N\n", "102-never/review/round-1.json": JSON.stringify(round(1, [], "not_run")), "archive/104-clean/change.md": "# C\n", "archive/104-clean/review/round-1.json": JSON.stringify(round(1, [], "clean")), "106-empty/change.md": "# E\n", "106-empty/review/round-1.json": JSON.stringify({ ...round(1, []), findings: [{ ...found("e1"), message: "" }] }) });
    expect(records.map((r) => [r.number, r.review?.findings, r.reviewUnreadable])).toEqual([["101", undefined, null], ["102", undefined, null], ["104", [], null], ["106", [expect.objectContaining({ text: "The review gave no description." })], null]]);
  });

  it.each([
    ["not JSON", "{"], ["null", "null"], ["no round number", { status: "open", findings: [] }], ["a finding with no fp", { ...round(1, ["a1"]), findings: [{ ...found("a1"), fp: "" }] }],
    ["a severity outside the three", { ...round(1, ["a1"]), findings: [{ ...found("a1"), severity: "critical" }] }], ["more findings than a change may send", round(1, Array.from({ length: 1001 }, (_, i) => `f${i}`))], ["a covered-by header with no name", round(1, []), "**Review:** covered-by\n"], ["211 AC2 a follow-ups.md that can't be read", round(1, []), "# B\n", { "103-bad/follow-ups.md/x": "" }],
  ])("AC4 %s marks only its own change unreadable", (_, file, header = "# B\n", more: Record<string, string> = {}) => {
    const records = repo({ "103-bad/change.md": header, "103-bad/review/round-1.json": typeof file === "string" ? file : JSON.stringify(file), "105-ok/change.md": "# O\n", "105-ok/review/round-1.json": JSON.stringify(round(1, ["a1"])), ...more });
    expect(records.map((r) => [r.number, r.review?.findings?.length, r.reviewUnreadable ?? null])).toEqual([["103", undefined, expect.stringMatching(/review|follow-ups/i)], ["105", 1, null]]);
  });

  it.each([
    ["**Review:** change", "change", null, false], ["**Review:** module-end", "module-end", null, false], ["", "change", null, false], ["**Review:** covered-by", "change", null, true],
    ["**Review:** covered-by 207-running", "covered-by", "207-running", false], [`**Review:** covered-by 207-${"a".repeat(101)}`, "change", null, true], ["**Review:** covered-by `207-running`", "covered-by", "207-running", false],
  ])("AC1 the header %s", (header, scope, coveredBy, broken) => {
    expect(reviewLine(`# T\n\n${header}\n\n## Problem\n**Review:** module-end`)).toEqual({ scope, coveredBy, broken });
  });

  it.each([
    ["One. Two. Three.", "One. Two."], ["[design] Saves twice. Fix: lock the row.", "Saves twice."], ["Breaks. ```js\nsecret()\n``` Again.", "Breaks. Again."],
    [`${"long ".repeat(80)}end.`, /^(long )+long…$/],
  ])("AC7 %s is cut short", (message, want) => {
    expect(shortText(message).length).toBeLessThanOrEqual(300);
    expect(shortText(message)).toEqual(typeof want === "string" ? want : expect.stringMatching(want));
  });
});
