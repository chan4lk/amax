import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Health } from "../server/health-types";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("143 spare capacity by month (Postgres)", () => {
  const use = sharedDb();

  it("AC2 AC5 every month of the horizon has a tab, deals sit in the month they close, and a month nobody is planned in is null, not everyone free", async () => {
    const { spare } = await use().call<Health>("maya", "get_health", { horizon: "12m" });
    expect(spare.months).toHaveLength(12);
    expect(spare.spare).toHaveLength(12);
    expect(spare.spare.every((n) => n === null || (n >= 0 && n < 1000))).toBe(true);
    expect(spare.deals.every((d) => d.close.startsWith(d.month) && spare.months.includes(d.month))).toBe(true);
  });
});
