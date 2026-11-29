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

const asManager = (tenantId: string, p: ProjectRef) => contextFor.job(tenantId, JOBS.riskScan, `user:${p.managerUserId}`);
const save = async (tenantId: string, p: ProjectRef, row: InsightInput | null) => (row ? (await recordInsight(asManager(tenantId, p), row), 1) : 0);

async function deliveryRows(db: Db, tenantId: string, projects: ProjectRef[], today: string) {
  const schedules = await withTenant(db, tenantId, (tx) => listProjectSchedules(tx));
  let n = 0;
  for (const p of projects) {
    const sched = schedules.find((x) => x.id === p.id);
    if (!sched) continue;
    const prior = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->>'trend' as trend from insights.insight where key = ${`risk:delivery:${p.key}`} and superseded_at is null`));
    n += await save(tenantId, p, deliveryRisk(p, sched, today, (prior[0]?.trend as string | undefined) ?? "steady"));
  }
  return n;
}

async function commercialRows(db: Db, tenantId: string, projects: ProjectRef[], today: string) {
  if (!(await withTenant(db, tenantId, (tx) => installed(tx, "finance.contract")))) return 0;
  let n = 0;
  for (const p of projects) {
    const contract = (await withTenant(db, tenantId, (tx) => listContractRefs(tx, asManager(tenantId, p)))).find((c) => c.projectId === p.id);
    n += await save(tenantId, p, contract ? commercialRisk(p, contract, today) : null);
  }
  return n;
}

async function peopleRows(db: Db, tenantId: string, projects: ProjectRef[], today: string) {
  let n = 0;
  for (const p of projects) {
    const v = await host().viewerFor(tenantId, p.managerUserId!);
    n += await save(tenantId, p, v ? await withTenant(db, tenantId, (tx) => projectRisk(tx, v, p, today)) : null);
  }
  return n;
}

export async function scanRisks(tenantId: string) {
  const db = getRuntime().db;
  const [{ today }, all] = await withTenant(db, tenantId, async (tx) => [await settingsOf(tx), await listProjectRefs(tx)] as const);
  const projects = all.filter((x) => x.managerUserId);
  const n = (await deliveryRows(db, tenantId, projects, today)) + (await commercialRows(db, tenantId, projects, today)) + (await peopleRows(db, tenantId, projects, today));
  return { summary: n ? `${n} project${n === 1 ? "" : "s"} at risk` : "No new risks" };
}
