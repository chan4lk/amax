import { describe, expect, it } from "vitest";
import { freeByMonth, lookBackDays } from "../server/health-free";

const staff = [
  { id: "a", joinedOn: null, leftOn: null },
  { id: "joiner", joinedOn: "2026-12-10", leftOn: null },
  { id: "leaver", joinedOn: null, leftOn: "2026-11-20" },
];
const plan = (month: string) => ({ personId: "a", month: `${month}-01`, percent: 50 });

describe("143 spare capacity per month", () => {
  it("a joiner is free only from their start month, a leaver only until theirs, and a month with no plan is null", () => {
    const totals = [plan("2026-10"), plan("2026-11"), plan("2026-12")];
    expect(freeByMonth(staff, totals, ["2026-10", "2026-11", "2026-12", "2027-01"])).toEqual([1.5, 1.5, 1.5, null]);
  });

  it("a part-time person is free against their own capacity, not against 100%", () => {
    const half = (id: string) => (id === "a" ? 50 : 100);
    expect(freeByMonth([{ id: "a", joinedOn: null, leftOn: null }], [{ personId: "a", month: "2026-10-01", percent: 20 }], ["2026-10"], (id) => half(id))).toEqual([0.3]);
  });
});

describe("142 the timesheet look-back", () => {
  it("starts at this week and goes back through last week to the start of the horizon", () => {
    const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    for (const days of [90, 365]) {
      const list = lookBackDays("2026-11-30", days, add);
      expect(list.slice(0, 2)).toEqual(["2026-11-30", "2026-11-23"]);
      expect(list.length).toBeGreaterThan(Math.floor(days / 7));
    }
  });
});
