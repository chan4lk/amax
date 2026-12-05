import { describe, expect, it } from "vitest";
import { foldWaiting, waitingCount, type OverviewWaiting } from "../src";

// 164 final pass: the summary names at most `keep` of a fold, after snoozes, and its "more" item counts as the people it
// stands for, so the section count and "Oldest 6 of N" count people, not cards. Fictional people.
const base = { group: "alert" as const, detail: null, context: "Git accounts", raisedBy: "amax", agent: true, action: "Ask", prompt: "p", pin: { label: "x", tool: "t", args: {} }, snoozeDays: 30 };
const MORE = { one: "1 more person", many: "{n} more people" };
const sent = (n: number): OverviewWaiting[] => [
  ...Array.from({ length: n }, (_, k) => ({ ...base, id: `p${k}`, title: `P${k}`, since: `2020-01-0${k + 1}`, fold: { key: "f", keep: 2 } })),
  ...(n > 2 ? [{ ...base, id: "more", title: "", since: "2030-01-01", fold: { key: "f", keep: 2, more: { total: n, ...MORE } } }] : []),
];

describe("164 fold of named alerts", () => {
  it.each([
    [3, [], ["P0", "P1", "1 more person"], 3],
    [4, [], ["P0", "P1", "2 more people"], 4],
    [7, [], ["P0", "P1", "5 more people"], 7],
    [4, ["p0"], ["P1", "P2", "1 more person"], 3],
    [7, ["p0", "p1"], ["P2", "P3", "3 more people"], 5],
    [3, ["p1"], ["P0", "P2"], 2],
    [7, ["more"], ["P0", "P1"], 2],
  ])("%i missing, %j snoozed: shows %j and counts %i", (n, snoozed, titles, count) => {
    const shown = foldWaiting(sent(n), (id) => snoozed.includes(id));
    expect([shown.map((i) => i.title), shown.reduce((c, i) => c + waitingCount(i), 0)]).toEqual([titles, count]);
  });
});
