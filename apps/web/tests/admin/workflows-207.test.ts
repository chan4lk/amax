import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { recordTick } from "@amax/core/server";
import type { RunView } from "@amax/workflows/server";
import { RunsCard } from "../../components/workflows/RunsCard";
import { StalledJobsCard } from "../../components/workflows/StalledJobsCard";
import { schedulerArea, settingsStatus } from "../../lib/admin/status";
import { readScheduler, schedulerNote, type SchedulerState } from "../../lib/scheduler";
import { adminDb, T } from "./fixture";

const UP: SchedulerState = { running: true, lastTickAt: "2026-12-15T10:00:00Z" };
const DOWN: SchedulerState = { running: false, lastTickAt: null };

describe("207 review round 1: what is said about the scheduler", () => {
  it.each([
    ["retry", "postgres", DOWN, /isn't running/], ["resume", "postgres", DOWN, /isn't running/], ["retry", "postgres", "unavailable", /Couldn't check/],
    ["retry", "postgres", UP, null], ["pause", "postgres", DOWN, null], ["cancel", "postgres", "unavailable", null],
    ["retry", "temporal", DOWN, null], ["resume", "temporal", DOWN, null], ["resume", "temporal", "unavailable", null],
    // Round 2: a Temporal run that was never launched is launched by a tick when resumed; a retry launches it at once.
    ["resume", "temporal, not launched", DOWN, /isn't running/], ["resume", "temporal, not launched", "unavailable", /Couldn't check/], ["resume", "temporal, not launched", UP, null],
    ["retry", "temporal, not launched", DOWN, null], ["pause", "temporal, not launched", DOWN, null], ["cancel", "temporal, not launched", DOWN, null],
  ] as const)("%s on %s, scheduler %j", (action, on, state, says) => {
    const note = schedulerNote(action, { engine: on.split(",")[0], launchedAt: on === "temporal" ? "2026-12-15T09:00:00Z" : null }, state);
    if (says) expect(note).toMatch(says);
    else expect(note).toBeNull();
  });

  const calm = { total: 3, off: 0, noZone: 0, failed: 0, stalledRuns: 0, stalledJobs: 0, state: UP };
  it.each([
    ["all well", {}, "good", "All on", undefined],
    ["stopped, over a failed run", { state: DOWN, failed: 1 }, "bad", "Not running", "the scheduler isn't running"],
    ["unreadable", { state: "unavailable" as const }, "bad", "Status unavailable", "amax couldn't check whether the scheduler is running"],
    ["a stalled run, over a failed one", { stalledRuns: 1, failed: 2 }, "bad", "1 stalled", "1 workflow run stalled"],
    ["stalled runs and a job", { stalledRuns: 2, stalledJobs: 1 }, "bad", "3 stalled", "2 workflow runs and 1 module job stalled"],
    ["failed", { failed: 2 }, "bad", "2 failed", "2 workflow runs failed"],
    ["paused", { off: 1 }, "warn", "1 paused", undefined],
  ])("the Settings hub card: %s", (_n, over, tone, text, attention) => {
    const area = schedulerArea({ ...calm, ...over });
    expect([area.chip, area.attention]).toEqual([{ tone, text }, attention]);
  });
});

describe.skipIf(!hasDb)("207 runs on Settings › Workflows and their tools", () => {
  let db: Awaited<ReturnType<typeof adminDb>>;
  let id: string;
  beforeAll(async () => {
    db = await adminDb();
    id = await db.engine.start(T, "core.audit-check", null, { startedBy: "test" });
    await db.t.owner`update workflows.run set locked_until = now() - interval '11 minutes', lease = gen_random_uuid() where id = ${id}`;
    await db.t.owner`insert into core.job (tenant_id, name, locked_until, run_at) values (${T}, 'notifications.digest', now() - interval '1 minute', now() - interval '20 minutes')`;
  });
  afterAll(() => db?.t.drop());
  const call = async <R,>(name: string, args: object = {}, who: "maya" | "nimal" = "maya") => (await db.registry.call(await db.as(who), name, args, { source: "mcp" })) as R;

  it("AC-1, AC-6 tools return the shown status and filter by it; the card labels it and offers retry and cancel in chat", async () => {
    const runs = await call<RunView[]>("list_workflow_runs", { status: "stalled" });
    expect(runs.map((r) => [r.id, r.shown])).toEqual([[id, "stalled"]]);
    expect(await call("list_workflow_runs", { status: "running" })).toEqual([]);
    expect((await call<RunView>("get_workflow_run", { runId: id })).shown).toBe("stalled");
    const html = renderToStaticMarkup(createElement(RunsCard, { runs }));
    expect(html).toContain(`id="run-${id}"`);
    expect(html).toMatch(/<span class="chip bad">Stalled<\/span><small>No worker since /);
    expect([...html.matchAll(/data-ask="(\w+)/g)].map((m) => m[1])).toEqual(["Retry", "Cancel"]);
    expect(renderToStaticMarkup(createElement(RunsCard, { runs: runs.map((r) => ({ ...r, engine: "temporal" })) }))).not.toContain("Ask to retry");
  });

  it("AC-6 stalled module jobs are listed, each pinned to itself, and the card is left out when there are none", async () => {
    const { total, jobs } = await call<{ total: number; jobs: { id: string; name: string }[] }>("list_stalled_jobs");
    expect(jobs.map((j) => j.name)).toEqual(["notifications.digest"]);
    expect(await call("list_stalled_jobs", { jobId: jobs[0].id })).toEqual({ total, jobs });
    expect(renderToStaticMarkup(createElement(StalledJobsCard, { total, jobs: jobs as never }))).not.toContain("longest overdue");
    expect(renderToStaticMarkup(createElement(StalledJobsCard, { total: 70, jobs: jobs as never }))).toMatch(/chip bad">70<.*The 1 longest overdue/);
    expect(renderToStaticMarkup(createElement(StalledJobsCard, { total: 0, jobs: [] }))).toBe("");
  });

  it("AC-5, AC-7 the new tools are for workflow admins only", async () => {
    for (const name of ["get_scheduler_status", "list_stalled_jobs"]) await expect(call(name, {}, "nimal"), name).rejects.toThrow(/forbidden/);
  });

  it("AC-8 the confirm card and the answer say a retried run waits for a stopped scheduler", async () => {
    const tool = db.registry.all.find((t) => t.name === "control_workflow_run")!;
    const card = async () => tool.card!((await db.as("maya")) as never, { runId: id, action: "retry" } as never);
    expect(await card()).toMatchObject({ title: "Retry the stalled Audit chain check run", look: { done: expect.stringContaining("The scheduler isn't running") } });
    await recordTick(db.app);
    expect((await card()).look?.done).not.toContain("scheduler");
    await db.t.owner`update core.scheduler_tick set ticked_at = now() - interval '11 minutes'`;
    expect(await call("control_workflow_run", { runId: id, action: "retry" })).toMatchObject({ note: expect.stringContaining("scheduler isn't running") });
    expect((await call<RunView>("get_workflow_run", { runId: id })).shown).toBe("running");
  });

  it("AC-8 the service refuses what chat does (208): a stalled run that never launched on Temporal can't be retried", async () => {
    const tool = db.registry.all.find((t) => t.name === "control_workflow_run")!;
    const [r] = await db.t.owner`insert into workflows.run (tenant_id, workflow, engine, status, started_by, locked_until) values (${T}, 'core.audit-check', 'temporal', 'running', 'test', now() - interval '1 hour') returning id`;
    const card = async (action: string) => tool.card!((await db.as("maya")) as never, { runId: r.id, action } as never);
    await expect(call("control_workflow_run", { runId: r.id, action: "retry" })).rejects.toThrow(/hasn't launched on Temporal yet/);
    expect((await card("cancel"))?.title).toContain("Cancel the stalled");
    await db.t.owner`delete from workflows.run where id = ${r.id}`;
  });

  it("AC-8 the confirm card for resuming a Temporal run says it waits for the scheduler only when it was never launched", async () => {
    const tool = db.registry.all.find((t) => t.name === "control_workflow_run")!;
    await db.t.owner`update core.scheduler_tick set ticked_at = now() - interval '11 minutes'`;
    const doneFor = async (launched: string | null) => {
      const [r] = await db.t.owner`insert into workflows.run (tenant_id, workflow, engine, status, started_by, launched_at) values (${T}, 'core.audit-check', 'temporal', 'paused', 'test', ${launched}) returning id`;
      const card = await tool.card!((await db.as("maya")) as never, { runId: r.id, action: "resume" } as never);
      await db.t.owner`delete from workflows.run where id = ${r.id}`;
      return card?.look?.done;
    };
    expect(await doneFor(null)).toContain("The scheduler isn't running");
    expect(await doneFor(new Date().toISOString())).not.toContain("scheduler");
  });

  it("AC-6, AC-7 the Settings hub's card agrees with the screen it opens", async () => {
    const card = async () => (await settingsStatus({ db: () => db.app, workflows: () => db.workflows, engine: async () => db.engine, tools: () => db.registry }, await db.as("maya"))).find((a) => a.id === "scheduler")!.chip.text;
    await db.t.owner`update core.scheduler_tick set ticked_at = now() - interval '11 minutes'`;
    expect(await card()).toBe("Not running");
    await recordTick(db.app);
    expect(await card()).toBe("1 stalled");
  });

  it("AC-7, AC-8 a status that can't be read is unavailable, and never makes an applied retry look failed", async () => {
    await db.t.owner`update workflows.run set status = 'failed' where id = ${id}`;
    await db.t.owner`revoke select on core.scheduler_tick from amax_app`;
    try {
      expect(await readScheduler(db.app)).toBe("unavailable");
      expect(await call("control_workflow_run", { runId: id, action: "retry" })).toMatchObject({ runId: id, note: expect.stringContaining("Couldn't check") });
      expect((await call<RunView>("get_workflow_run", { runId: id })).shown).toBe("running");
    } finally {
      await db.t.owner`grant select on core.scheduler_tick to amax_app`;
    }
    expect(await readScheduler(null)).toBe("unavailable");
  });
});
