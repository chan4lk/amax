import { describe, expect, it } from "vitest";
import { freeByMonth } from "../server/health-free";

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
});
