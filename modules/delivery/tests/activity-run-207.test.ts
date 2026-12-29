import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withTenant } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { contextFor, withRun } from "@amax/core/server";
import { recordActivity } from "../server/activity";

const T = "00000000-0000-4000-8000-0000000000d7";
const RUN = "00000000-0000-4000-8000-00000000207a";

describe.skipIf(!hasDb)("207 AC-9 an activity line keeps the run it was written in", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  beforeAll(async () => {
    t = await migratedDatabase();
    await t.owner`insert into core.tenant (id, name) values (${T}, 'Lumen Labs')`;
  });
  afterAll(() => t?.drop());

  it("stores the run inside a step, and nothing outside one", async () => {
    const write = (text: string) => withTenant(t.app(), T, (tx) => recordActivity(tx, contextFor.job(T, "test"), { text }));
    await withRun(RUN, () => write("in a run"));
    await write("on its own");
    const rows = await t.owner`select text, run_id from delivery.activity`;
    expect(Object.fromEntries(rows.map((r) => [r.text, r.run_id]))).toEqual({ "in a run": RUN, "on its own": null });
  });
});
