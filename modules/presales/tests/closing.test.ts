import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { dealsClosing, listOpportunityRefs } from "../contracts";
import { presalesDb } from "./db";

describe.skipIf(!hasDb)("143 dealsClosing (Postgres)", () => {
  let db: Awaited<ReturnType<typeof presalesDb>>;
  beforeAll(async () => { db = await presalesDb(); }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC1 returns only open deals that close inside the range, earliest first, and none outside it", async () => {
    const all = await db.tx((tx) => dealsClosing(tx, { from: "2000-01-01", to: "2100-01-01" }));
    const open = await db.tx((tx) => listOpportunityRefs(tx, { open: true }));
    expect(all.length).toBe(open.length);
    expect(all.map((d) => d.expectedClose)).toEqual([...all.map((d) => d.expectedClose)].sort());
    expect(await db.tx((tx) => dealsClosing(tx, { from: "1990-01-01", to: "1990-01-31" }))).toEqual([]);
  });
});
