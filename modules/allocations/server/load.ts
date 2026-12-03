import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { listEmploymentPeriods } from "@amax/hr/contracts";
import type { Viewer } from "@amax/auth";
import { contextFor, type ServiceContext } from "@amax/core/server";
import { fteIn, monthLabel } from "./months";
import { isOver } from "./is-over";

export const monthWords = (month: string) => `${monthLabel(month, "long")} ${month.slice(0, 4)}`;

export async function capacitiesOf(tx: Tx, reader: Viewer | ServiceContext, personId: string, months: string[]) {
  const periods = await listEmploymentPeriods(tx, contextFor.job(reader.tenantId, "allocations.capacity"), [personId]);
  return months.map((m) => Math.round(fteIn(periods, m) * 100));
}

export async function loadOf(tx: Tx, reader: Viewer | ServiceContext, personId: string, months: string[]) {
  const rows = await tx.execute(sql`select month::text as month, sum(percent)::int as total from allocations.allocation
    where person_id = ${personId} and month between ${months[0]}::date and ${months[months.length - 1]}::date group by month`);
  const total = (m: string) => Number(rows.find((r) => r.month === m)?.total ?? 0);
  const top = [...months].sort((a, b) => total(b) - total(a) || a.localeCompare(b))[0];
  const caps = await capacitiesOf(tx, reader, personId, months);
  return { month: monthWords(top), iso: top, total: total(top), settled: months.filter((m, i) => !isOver(total(m), caps[i])).map(monthWords) };
}

export async function capacityOf(tx: Tx, reader: Viewer | ServiceContext, personId: string, month: string) {
  return (await capacitiesOf(tx, reader, personId, [month]))[0];
}
