import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime, listStalledJobs, registryFrom, runDueJobs, schedulerStatus } from "../src/server";
import { jobShown } from "../src/scheduler-status";

const T = "00000000-0000-4000-8000-0000000000c7";

describe.skipIf(!hasDb)("207 the scheduler's last tick and stalled module jobs", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  beforeAll(async () => {
    t = await migratedDatabase();
    await t.owner`insert into core.tenant (id, name) values (${T}, 'Lumen Labs')`;
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
  });
  afterAll(() => t?.drop());

  it("AC-7 not running before the first tick or 10 minutes after the last; running once a tick starts", async () => {
    expect(await schedulerStatus(app)).toEqual({ running: false, lastTickAt: null });
    await runDueJobs(app, registryFrom([]));
    expect(await schedulerStatus(app)).toEqual({ running: true, lastTickAt: expect.any(String) });
    await t.owner`update core.scheduler_tick set ticked_at = now() - interval '9 minutes'`;
    expect((await schedulerStatus(app)).running).toBe(true);
    await t.owner`update core.scheduler_tick set ticked_at = now() - interval '11 minutes'`;
    expect((await schedulerStatus(app)).running).toBe(false);
  });

  it("AC-1, AC-2, AC-6 a job's shown status, and the list of stalled ones", async () => {
    const rows: [string, string, number | null, number, string | null][] = [
      ["due", "pending", null, -20, "queued"], ["later", "pending", null, 20, null], ["leased", "pending", 4, -20, "running"],
      ["stuck", "pending", -1, -11, "stalled"], ["just due", "pending", -1, -9, "queued"], ["done", "done", null, -20, "completed"], ["failed", "failed", null, -20, "failed"],
    ];
    for (const [name, status, lock, due] of rows) {
      await t.owner`insert into core.job (tenant_id, name, status, locked_until, run_at, attempts) values (${T}, ${name}, ${status}, now() + make_interval(mins => ${lock}::int), now() + make_interval(mins => ${due}::int), 2)`;
    }
    const shown = await withTenant(app, T, (tx) => tx.execute(sql`select j.name, ${jobShown} as shown from core.job j`));
    expect(Object.fromEntries(shown.map((r) => [r.name, r.shown]))).toEqual(Object.fromEntries(rows.map((r) => [r[0], r[4]])));
    const stalled = await withTenant(app, T, (tx) => listStalledJobs(tx));
    expect(stalled).toMatchObject({ total: 1, jobs: [{ name: "stuck", status: "stalled", attempts: 2, lastError: null }] });
    expect(await withTenant(app, T, (tx) => listStalledJobs(tx, stalled.jobs[0].id))).toEqual(stalled);

    // The list stops at 50; the count doesn't.
    await t.owner`insert into core.job (tenant_id, name, locked_until, run_at) select ${T}, 'many', now() - interval '1 minute', now() - interval '20 minutes' from generate_series(1, 60)`;
    const many = await withTenant(app, T, (tx) => listStalledJobs(tx));
    expect([many.total, many.jobs.length]).toEqual([61, 50]);
  });
});
