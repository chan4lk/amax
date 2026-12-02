import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { contextFor, getRuntime } from "@amax/core/server";
import { withTenant } from "@amax/db";
import { listProjectRefs } from "@amax/delivery/contracts";
import { host } from "@amax/agents/run";
import { peopleRows } from "../server/risk-rows";
import { scanRisks } from "../server/risk";
import type { Insights } from "../server/views";
import { retireRisks } from "../server/write";
import { sharedDb, T } from "./db";

const job = () => contextFor.job(T, "insights.risk-scan");
const HRI = sql`(select id from delivery.project where key = 'HRI')`;

describe.skipIf(!hasDb)("140 the risk scan follows the data (Postgres)", () => {
  const use = sharedDb();
  const risks = async (tab: string) => (await use().call<Insights>("maya", "get_insights", {})).risks.filter((x) => x.data.tab === tab);
  const titles = async (tab: string) => (await risks(tab)).map((x) => x.title);

  it("AC1 AC3 a row goes when its project stops qualifying, a project the scan could not refresh is marked, and retiring keeps only what it is told to", async () => {
    const db = use();
    for (const [tab, title, change, restore] of [
      ["delivery", "Fleet Tracker", sql`update delivery.project set go_live_date = '2026-10-01' where key = 'FLT'`, sql`update delivery.project set go_live_date = '2026-10-23' where key = 'FLT'`],
      ["people", "HR Insights", sql`update delivery.project set go_live_date = '2026-10-18' where key = 'HRI'`, sql`update delivery.project set go_live_date = '2026-10-23' where key = 'HRI'`],
    ] as const) {
      await scanRisks(T);
      expect(await titles(tab)).toContain(title);
      await db.q(change);
      await scanRisks(T);
      expect(await titles(tab)).not.toContain(title);
      await db.q(restore);
    }
    const done = await db.q(sql`select id, tasks_done from delivery.proposal where project_id = ${HRI}`);
    await db.q(sql`update delivery.proposal set tasks_done = tasks_total where project_id = ${HRI}`);
    await scanRisks(T);
    expect(await titles("delivery")).not.toContain("HR Insights");
    for (const r of done) await db.q(sql`update delivery.proposal set tasks_done = ${r.tasks_done} where id = ${r.id}`);
    for (const tab of ["delivery", "commercial", "people"] as const) {
      await scanRisks(T);
      const [first] = await risks(tab);
      await retireRisks(job(), { tab, kept: [first.key!], stale: [] });
      expect((await titles(tab)).length).toBe(1);
    }
    await scanRisks(T);
    const [any] = await risks("people");
    await retireRisks(job(), { tab: "people", kept: [any.key!], stale: [any.key!] });
    expect((await risks("people")).find((x) => x.key === any.key)?.data.stale).toBe(true);
  }, 240_000);
  it("AC3 a manager the scan cannot look up keeps every row and marks it not refreshed, on all three tabs", async () => {
    await scanRisks(T);
    const before = Object.fromEntries(await Promise.all(["delivery", "commercial", "people"].map(async (tab) => [tab, await titles(tab)] as const)));
    const deps = host(), original = deps.viewerFor;
    deps.viewerFor = async () => null;
    try { await scanRisks(T); } finally { deps.viewerFor = original; }
    for (const tab of ["delivery", "commercial", "people"] as const) {
      const rows = await risks(tab);
      expect(before[tab].length).toBeGreaterThan(0);
      expect(rows.map((x) => x.title).sort()).toEqual([...before[tab]].sort());
      expect(rows.every((x) => x.data.stale === true)).toBe(true);
    }
    await scanRisks(T);
    expect((await risks("delivery")).some((x) => x.data.stale === true)).toBe(false);
  }, 240_000);
  it("AC3 a People row is kept as unknown when the manager can be found but the project has no schedule they may read, and saved when the schedule only has no go-live date", async () => {
    const db = getRuntime().db;
    const projects = (await withTenant(db, T, (tx) => listProjectRefs(tx))).filter((p) => p.managerUserId);
    expect(projects.length).toBeGreaterThan(0);
    const none = await peopleRows(db, T, projects, "2026-10-16", []);
    expect(none.saved).toEqual([]);
    expect([...none.unknown].sort()).toEqual(projects.map((p) => `risk:people:${p.key}`).sort());
    const undated = projects.map((p) => ({ id: p.id, key: p.key, goLiveDate: null, sprintStart: null, sprintDone: 0, tasksLeft: 0 }));
    const some = await peopleRows(db, T, projects, "2026-10-16", undated);
    expect(some.unknown).toEqual([]);
  }, 240_000);
});
