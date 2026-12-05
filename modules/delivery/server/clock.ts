import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";

/**
 * "Today" for a tenant's date windows: its delivery.clock_pin row (a validated date; the visual tests
 * pin fixtures.md's Oct 16, 2026), else the real date. Per tenant, module data, no process env.
 */
export const clockOf = async (tx: Tx): Promise<Date> => {
  const [r] = await tx.execute(sql`select today::text as today from delivery.clock_pin`);
  return r ? new Date(`${r.today as string}T15:00:00Z`) : new Date();
};

export const monthStart = (d: Date, by = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1)).toISOString();

/**
 * 160 review rounds 1 and 2: the clock's day (YYYY-MM-DD, UTC), the contract that gives the Overview's top-contributor
 * tabs one window: from the 1st of its month to the end of that day, as Shipped and its count use.
 */
export const currentDay = async (tx: Tx) => (await clockOf(tx)).toISOString().slice(0, 10);
