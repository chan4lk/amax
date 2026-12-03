import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { listEmploymentPeriods } from "@amax/hr/contracts";
import type { Viewer } from "@amax/auth";
import type { ServiceContext } from "@amax/core/server";
import { fteIn } from "./months";
import { monthLabel } from "./months";

export const monthWords = (month: string) => `${monthLabel(month, "long")} ${month.slice(0, 4)}`;

export async function loadOf(tx: Tx, personId: string, months: string[]) {
  const rows = await tx.execute(sql`select month::text as month, sum(percent)::int as total from allocations.allocation
    where person_id = ${personId} and month between ${months[0]}::date and ${months[months.length - 1]}::date group by month`);
  const total = (m: string) => Number(rows.find((r) => r.month === m)?.total ?? 0);
  const top = [...months].sort((a, b) => total(b) - total(a) || a.localeCompare(b))[0];
  return { month: monthWords(top), iso: top, total: total(top), settled: months.filter((m) => total(m) <= 100).map(monthWords) };
}

export async function capacityOf(tx: Tx, reader: Viewer | ServiceContext, personId: string, month: string) {
  return Math.round(fteIn(await listEmploymentPeriods(tx, reader, [personId]), month) * 100);
}
