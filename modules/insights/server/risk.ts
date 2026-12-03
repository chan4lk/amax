import { withTenant } from "@amax/db";
import { getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { listProjectRefs, listProjectSchedules } from "@amax/delivery/contracts";
import { settingsOf } from "./read";
import { asJob, commercialRows, deliveryRows, peopleRows } from "./risk-rows";
import { retireRisks } from "./write";

export async function scanRisks(tenantId: string) {
  const db = getRuntime().db;
  const [{ today }, all] = await withTenant(db, tenantId, async (tx) => [await settingsOf(tx), await listProjectRefs(tx)] as const);
  const projects = all.filter((x) => x.managerUserId);
  const schedules = (await Promise.all(projects.map(async (p) => {
    const reader = await host().viewerFor(tenantId, p.managerUserId!);
    return reader ? withTenant(db, tenantId, (tx) => listProjectSchedules(tx, reader, [p.id])) : [];
  }))).flat();
  const ran = [["delivery", await deliveryRows(db, tenantId, projects, today, schedules)], ["commercial", await commercialRows(db, tenantId, projects, today)], ["people", await peopleRows(db, tenantId, projects, today, schedules)]] as const;
  const shown = new Set<string>();
  for (const [tab, rows] of ran) {
    if (!rows) { await retireRisks(asJob(tenantId), { tab, kept: [], stale: [] }); continue; }
    await retireRisks(asJob(tenantId), { tab, kept: [...rows.saved, ...rows.unknown], stale: rows.unknown });
    rows.saved.forEach((key) => shown.add(key.split(":")[2]));
  }
  return { summary: shown.size ? `${shown.size} project${shown.size === 1 ? "" : "s"} at risk` : "No new risks" };
}
