import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { refuseAdd } from "../server/add-person-card";
import { PICK_REGION } from "../server/region-check";
import { hrDatabase } from "./setup";

describe.skipIf(!hasDb)("210 review: an unknown region is refused when the person edits or confirms, not on the model's draft (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let lanka: string;
  beforeAll(async () => {
    db = await hrDatabase();
    lanka = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());

  it.each([["India"], ["Atlantis"], ["XX"]])("refuses %s on the region field at edit and confirm", async (entity) => {
    await expect(refuseAdd(await db.as("maya"), { entity })).rejects.toMatchObject({ field: "entity", message: PICK_REGION });
  });

  it.each([["India"], ["Atlantis"]])("lets the model's draft with %s open the card", async (entity) => {
    await expect(refuseAdd(await db.as("maya"), { entity }, { draft: true })).resolves.toBeUndefined();
  });

  it("accepts a region that resolves to one entity", async () => {
    await expect(refuseAdd(await db.as("maya"), { entity: lanka })).resolves.toBeUndefined();
  });
});
