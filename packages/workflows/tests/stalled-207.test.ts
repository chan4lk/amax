import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { currentRunId } from "@amax/core/server";
import { hasDb } from "@amax/db/testdb";
import { createPostgresEngine, getRun, listExecuting, listRuns, runRefusal } from "../src/server";
import { executingSql } from "../src/views";
import { executeStep } from "../src/execute";
import { resolveStep } from "../src/duration";
import { count } from "./fixtures/workflows";
import { admin, pause, pgHarness, seeAll, settle, TENANT, type Harness } from "./harness";

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const ahead = (min: number) => ago(-min);

describe.skipIf(!hasDb)("207 running and stalled runs", () => {
  let h: Harness;
  beforeAll(async () => void (h = await pgHarness()), 60_000);
  afterAll(async () => void (await h?.close()));
  afterEach(async () => void (await h.t.owner`delete from workflows.run`));

  const start = () => h.engine.start(TENANT, "test.counter", null, { startedBy: "test" });
  const run = async (id: string) => (await getRun(h.db, h.registry, TENANT, id, seeAll))!;

  it.each([
    ["running, lease held", { status: "running", locked_until: ahead(5), wake_at: ago(60) }, "running"],
    ["running, between tries", { status: "running", locked_until: null, wake_at: ahead(5) }, "running"],
    ["running, lease 9 min past", { status: "running", locked_until: ago(9), wake_at: ago(60) }, "running"],
    ["running, lease 11 min past", { status: "running", locked_until: ago(11), wake_at: ago(60) }, "stalled"],
    ["running, due 9 min, never picked up", { status: "running", locked_until: null, wake_at: ago(9) }, "running"],
    ["running, due 11 min, never picked up", { status: "running", locked_until: null, wake_at: ago(11) }, "stalled"],
    ["woken from a sleep and executing", { status: "sleeping", locked_until: ahead(5), wake_at: ago(1) }, "running"],
    ["woken from a wait, worker gone", { status: "waiting", locked_until: ago(11), wake_at: ago(20) }, "stalled"],
    ["sleeping", { status: "sleeping", locked_until: null, wake_at: ahead(60) }, "waiting"],
    ["waiting for an event for days", { status: "waiting", locked_until: null, wake_at: null }, "waiting"],
    ["paused", { status: "paused", locked_until: null, wake_at: ago(60) }, "paused"],
    ["completed", { status: "completed", locked_until: null, wake_at: null }, "completed"],
    ["failed", { status: "failed", locked_until: null, wake_at: null }, "failed"],
    ["cancelled", { status: "cancelled", locked_until: null, wake_at: null }, "cancelled"],
    ["Temporal, not launched", { status: "running", engine: "temporal", launched_at: null, locked_until: null, wake_at: ago(60) }, "queued"],
    ["Temporal, launched", { status: "running", engine: "temporal", launched_at: ago(60), locked_until: null, wake_at: ago(60) }, "running"],
    // Review final pass: a tick's claim left behind on a launched run isn't the run's worker.
    ["Temporal, launched, tick's lease left behind", { status: "running", engine: "temporal", launched_at: ago(60), locked_until: ago(60), wake_at: ago(60) }, "running"],
    ["Temporal, launched and sleeping, tick's lease left behind", { status: "sleeping", engine: "temporal", launched_at: ago(60), locked_until: ago(60), wake_at: ahead(60) }, "waiting"],
    ["Temporal, launched and waiting, tick's lease left behind", { status: "waiting", engine: "temporal", launched_at: ago(60), locked_until: ago(60), wake_at: null }, "waiting"],
    ["Temporal, not launched, tick's lease left behind", { status: "running", engine: "temporal", launched_at: null, locked_until: ago(60), wake_at: ago(60) }, "stalled"],
  ])("AC-1, AC-2 %s", async (_n, row, shown) => {
    const id = await start();
    await h.t.owner`update workflows.run set ${h.t.owner(row as never)} where id = ${id}`;
    const r = await run(id);
    expect([r.shown, r.status]).toEqual([shown, row.status]);
    expect(Boolean(r.stalledSince)).toBe(shown === "stalled");
    expect((await listExecuting(h.db, h.registry, TENANT)).map((x) => x.shown)).toEqual(["running", "stalled"].includes(shown) ? [shown] : []);
  });

  it.each([
    ["retry", "stalled", "postgres", "running", null], ["retry", "failed", "postgres", "failed", null], ["retry", "failed", "temporal", "failed", null],
    ["retry", "stalled", "temporal", "running", /hasn't launched on Temporal yet/], ["retry", "running", "postgres", "running", /can't retry a running run/],
    ["retry", "running", "postgres", "sleeping", /can't retry a running run/], ["cancel", "stalled", "temporal", "running", null],
    ["resume", "paused", "temporal", "paused", null], ["resume", "completed", "postgres", "completed", /can't resume a completed run/],
  ] as const)("AC-8 %s on a run shown %s on %s, stored %s", (action, shown, engine, status, says) => {
    const refusal = runRefusal(action, { shown, engine, status });
    if (says) expect(refusal).toMatch(says);
    else expect(refusal).toBeNull();
  });

  it("AC-4 the badge's one read uses the run_due index among many finished runs", async () => {
    await h.t.owner`insert into workflows.run (tenant_id, workflow, status, started_by, finished_at) select ${TENANT}, 'test.counter', 'completed', 'test', now() from generate_series(1, 5000)`;
    await start();
    await h.t.owner`analyze workflows.run`;
    const plan = await withTenant(h.db, TENANT, (tx) => tx.execute(sql`explain ${executingSql}`));
    expect(JSON.stringify(plan)).toContain("run_due");
  });

  it("AC-6 the screen's list puts stalled runs first and keeps an old executing run past the latest ones", async () => {
    const [old, stalled, ...rest] = await Promise.all(Array.from({ length: 6 }, start));
    await h.t.owner`update workflows.run set status = 'completed', wake_at = null where id in ${h.t.owner(rest)}`;
    await h.t.owner`update workflows.run set created_at = now() - interval '2 days', locked_until = now() + interval '5 minutes' where id = ${old}`;
    await h.t.owner`update workflows.run set created_at = now() - interval '3 days', locked_until = now() - interval '1 hour' where id = ${stalled}`;
    const ids = (await listRuns(h.db, h.registry, TENANT, seeAll, { screen: true, limit: 2 })).map((r) => r.id);
    expect(ids).toHaveLength(4);
    expect([ids[0], ids[3]]).toEqual([stalled, old]);
    expect((await listRuns(h.db, h.registry, TENANT, seeAll, { status: "stalled" })).map((r) => r.id)).toEqual([stalled]);
  });

  it("AC-8, AC-12 a run whose worker is dropped mid-step stalls, is retried from chat's service and completes; the old worker writes nothing", async () => {
    const one = createPostgresEngine({ db: h.t.app(), registry: h.registry });
    const id = await one.start(TENANT, "test.slow", { ms: 3000 }, { startedBy: "test" });
    const lost = one.tick();
    for (let i = 0; i < 200 && count(`slow:${id}`) === 0; i++) await pause(20);
    expect((await run(id)).shown).toBe("running");
    await expect(h.engine.control(admin, id, "retry")).rejects.toThrow(/can't retry a running run/);

    await h.t.owner`update workflows.run set locked_until = now() - interval '11 minutes' where id = ${id}`;
    expect((await run(id)).shown).toBe("stalled");
    await h.engine.control(admin, id, "retry");
    expect((await run(id)).shown).toBe("running");
    await lost;
    expect((await run(id)).steps.filter((s) => s.status === "done")).toEqual([]);

    const done = await settle(h, id, ["completed"]);
    expect([done.shown, count(`slow:${id}`), count(`after:${id}`)]).toEqual(["completed", 2, 1]);
    const [audit] = await h.t.owner`select before, after from core.audit_event where action = 'workflows.run.retry' and resource_id = ${id}`;
    expect(audit).toMatchObject({ before: { status: "running", stalled: true }, after: { status: "running" } });
  }, 60_000);

  it("AC-8 a stalled run's completed steps are kept on retry, and it can be cancelled instead", async () => {
    const [kept, dropped] = [await start(), await start()];
    for (const id of [kept, dropped]) {
      await h.t.owner`insert into workflows.step (run_id, tenant_id, name, seq, kind, status, attempts, result) values (${id}, ${TENANT}, 'a', 1, 'step', 'done', 1, 'null')`;
      await h.t.owner`update workflows.run set locked_until = now() - interval '11 minutes', lease = gen_random_uuid() where id = ${id}`;
    }
    await h.engine.control(admin, dropped, "cancel");
    await h.engine.control(admin, kept, "retry");
    await settle(h, kept, ["completed"]);
    expect([count(`a:${kept}`), count(`b:${kept}`), (await run(dropped)).shown]).toEqual([0, 1, "cancelled"]);
  }, 60_000);

  it("AC-8 a retry that meets a worker's uncommitted claim waits for it, is refused, and leaves the new lease alone", async () => {
    const id = await start();
    await h.t.owner`update workflows.run set locked_until = now() - interval '11 minutes', lease = gen_random_uuid() where id = ${id}`;
    const { lease, outcome } = await h.t.owner.begin(async (worker) => {
      const [claimed] = await worker`select * from workflows.claim_runs(300, 1)`;
      expect(claimed?.id).toBe(id);
      const outcome = h.engine.control(admin, id, "retry").then(() => "retried", (e: Error) => e.message);
      // Only commit once the retry is really waiting on the claimed row.
      for (let i = 0; ; i++) {
        const [{ n }] = await h.t.owner`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`;
        if (n > 0) break;
        if (i > 250) throw new Error("the retry never waited for the claim");
        await pause(20);
      }
      return { lease: claimed.lease as string, outcome: [outcome] };
    });
    expect(await outcome[0]).toMatch(/can't retry a running run/);
    const [now] = await h.t.owner`select lease, locked_until > now() as held from workflows.run where id = ${id}`;
    expect(now).toEqual({ lease, held: true });
  }, 20_000);

  it("AC-9 code in a step knows its run, and code outside one doesn't", async () => {
    const out = await executeStep(async () => currentRunId(), resolveStep({}), { tenantId: TENANT, runId: "r-1", step: "s", attempt: 1, actsFor: null });
    expect([out.ok && out.result, currentRunId()]).toEqual(["r-1", null]);
  });
});
