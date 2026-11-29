import { sql } from "drizzle-orm";
import { withTenant, type Db } from "@amax/db";
import { contextFor, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { listContractRefs } from "@amax/finance/contracts";
import { listProjectRefs, listProjectSchedules, type ProjectRef } from "@amax/delivery/contracts";
import { JOBS } from "../contracts";
import { installed, settingsOf } from "./read";
import { commercialRisk } from "./risk-commercial";
import { deliveryRisk } from "./risk-delivery";
import { projectRisk } from "./risk-people";
import { recordInsight, type InsightInput } from "./write";

type Tab = "delivery" | "commercial" | "people";
const asManager = (tenantId: string, p: ProjectRef) => contextFor.job(tenantId, JOBS.riskScan, `user:${p.managerUserId}`);

async function save(tenantId: string, p: ProjectRef, row: InsightInput | null) {
  if (!row) return [];
  await recordInsight(asManager(tenantId, p), row);
  return [row.key!];
}

async function retire(db: Db, tenantId: string, tab: Tab, kept: string[]) {
  const keep = kept.length ? sql`and key not in (${sql.join(kept.map((k) => sql`${k}`), sql`, `)})` : sql``;
  await withTenant(db, tenantId, (tx) => tx.execute(sql`update insights.insight set superseded_at = now() where key like ${`risk:${tab}:%`} and superseded_at is null ${keep}`));
}

async function deliveryRows(db: Db, tenantId: string, projects: ProjectRef[], today: string) {
  const schedules = await withTenant(db, tenantId, (tx) => listProjectSchedules(tx, projects.map((p) => p.id)));
  const kept: string[] = [];
  for (const p of projects) {
    const sched = schedules.find((x) => x.id === p.id);
    if (!sched) continue;
    const prior = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->>'percent' as percent from insights.insight where key = ${`risk:delivery:${p.key}`} and superseded_at is null`));
    kept.push(...(await save(tenantId, p, deliveryRisk(p, sched, today, prior[0]?.percent == null ? null : Number(prior[0].percent)))));
  }
  return kept;
}

async function commercialRows(db: Db, tenantId: string, projects: ProjectRef[], today: string) {
  if (!(await withTenant(db, tenantId, (tx) => installed(tx, "finance.contract")))) return null;
  const kept: string[] = [];
  for (const p of projects) {
    const contracts = (await withTenant(db, tenantId, (tx) => listContractRefs(tx, asManager(tenantId, p)))).filter((c) => c.projectId === p.id);
    kept.push(...(await save(tenantId, p, commercialRisk(p, contracts, today))));
  }
  return kept;
}

async function peopleRows(db: Db, tenantId: string, projects: ProjectRef[], today: string, goLive: Map<string, string | null>) {
  const kept: string[] = [];
  for (const p of projects) {
    const v = await host().viewerFor(tenantId, p.managerUserId!);
    kept.push(...(await save(tenantId, p, v ? await withTenant(db, tenantId, (tx) => projectRisk(tx, v, p, today, goLive.get(p.id) ?? null)) : null)));
  }
  return kept;
}

export async function scanRisks(tenantId: string) {
  const db = getRuntime().db;
  const [{ today }, all] = await withTenant(db, tenantId, async (tx) => [await settingsOf(tx), await listProjectRefs(tx)] as const);
  const projects = all.filter((x) => x.managerUserId);
  const goLive = new Map((await withTenant(db, tenantId, (tx) => listProjectSchedules(tx, projects.map((p) => p.id)))).map((s) => [s.id, s.goLiveDate]));
  let n = 0;
  for (const [tab, kept] of [["delivery", await deliveryRows(db, tenantId, projects, today)], ["commercial", await commercialRows(db, tenantId, projects, today)], ["people", await peopleRows(db, tenantId, projects, today, goLive)]] as const) {
    if (!kept) continue;
    await retire(db, tenantId, tab, kept);
    n += kept.length;
  }
  return { summary: n ? `${n} project${n === 1 ? "" : "s"} at risk` : "No new risks" };
}
