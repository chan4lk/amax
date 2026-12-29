import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { proposeWrite } from "@amax/chat/engine";
import { hasDb } from "@amax/db/testdb";
import { adminDb, T } from "./fixture";

type Stored = { status: string; engine?: "postgres" | "temporal"; stalled?: boolean };

// Every case goes through chat's own proposeWrite: calling the tool's card directly is how 207 missed this.
describe.skipIf(!hasDb)("208 chat refuses a run action before any confirm card", () => {
  let db: Awaited<ReturnType<typeof adminDb>>;
  beforeAll(async () => { db = await adminDb(); });
  afterAll(() => db?.t.drop());

  const propose = async (runId: string, action: string) =>
    proposeWrite(db.registry.all.find((t) => t.name === "control_workflow_run")!, await db.as("maya"), { runId, action });
  const add = async ({ status, engine = "postgres", stalled = false }: Stored, tenant: string = T) => {
    const [r] = await db.t.owner`insert into workflows.run (tenant_id, workflow, engine, status, started_by, locked_until)
      values (${tenant}, 'core.audit-check', ${engine}, ${status}, 'test', ${stalled ? new Date(Date.now() - 3_600_000).toISOString() : null}) returning id`;
    return r.id as string;
  };
  const stored = async (id: string) => (await db.t.owner`select * from workflows.run where id = ${id}`)[0];

  it.each<[string, Stored, string]>([
    ["retry", { status: "completed" }, "can't retry a completed run"],
    ["retry", { status: "running" }, "can't retry a running run"],
    ["retry", { status: "cancelled" }, "can't retry a cancelled run"],
    ["resume", { status: "running" }, "can't resume a running run"],
    ["pause", { status: "completed" }, "can't pause a completed run"],
    ["cancel", { status: "completed" }, "can't cancel a completed run"],
    ["retry", { status: "running", engine: "temporal", stalled: true }, "hasn't launched on Temporal yet"],
  ])("AC-1 %s on %j makes no card and says why", async (action, run, why) => {
    const id = await add(run);
    const before = await stored(id);
    expect(await propose(id, action)).toEqual({ refused: { status: "not_proposed", note: expect.stringContaining(why) } });
    expect(await stored(id)).toEqual(before);
  });

  it("AC-2 a missing run and another tenant's run are both 'not found', with no card", async () => {
    const other = randomUUID();
    await db.t.owner`insert into core.tenant (id, name) values (${other}, 'Orbit Test')`;
    for (const id of [randomUUID(), await add({ status: "failed" }, other)])
      expect(await propose(id, "retry")).toEqual({ refused: { status: "not_proposed", note: `No confirm card was made: run ${id} not found.` } });
  });

  it.each<[string, Stored, string]>([
    ["retry", { status: "failed" }, "Retry the failed Audit chain check run"],
    ["retry", { status: "running", stalled: true }, "Retry the stalled Audit chain check run"],
    ["pause", { status: "running" }, "Pause the running Audit chain check run"],
    ["cancel", { status: "running" }, "Cancel the running Audit chain check run"],
    ["resume", { status: "paused" }, "Resume the paused Audit chain check run"],
  ])("AC-3 %s on %j still gets its own card", async (action, run, title) => {
    const p = await propose(await add(run), action);
    expect(p).toMatchObject({ action: { title, lines: expect.arrayContaining([expect.objectContaining({ label: "Status" })]) } });
  });

  it("AC-4 a run that changes after its card is refused by the service", async () => {
    const id = await add({ status: "failed" });
    expect(await propose(id, "retry")).toHaveProperty("action");
    await db.t.owner`update workflows.run set status = 'completed' where id = ${id}`;
    await expect(db.registry.call(await db.as("maya"), "control_workflow_run", { runId: id, action: "retry" }, { source: "chat" })).rejects.toThrow("can't retry a completed run");
  });
});
