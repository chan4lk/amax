import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { contextFor } from "@amax/core/server";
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
});
