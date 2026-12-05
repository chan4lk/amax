import { sql } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import { ACTIVE, endOfDay, read } from "./queries";
import { clockOf, monthStart } from "./clock";
import { proposalInProd } from "./in-prod";

/** 160 AC-2: proposals `p` (on project `pr`) shipped to Prod by the In Prod rule, on active projects, from `from` until the end of `now`'s day. */
export const shippedBetween = (from: string, now: Date) =>
  sql`p.phase = 'released' and ${proposalInProd} and pr.status = 'active' and ${ACTIVE} and p.released_at >= ${from} and p.released_at < ${endOfDay(now)}`;

export type ShippedLeader = { userId: string; name: string; proposals: number };

/**
 * 160 AC-2, AC-7: who owns the most proposals shipped to Prod this calendar month, by the same rule and month as the
 * card's count (shippedBetween), ties by name. Also get_shipped_leaders, the Shipped tab's pin.
 */
export const shippedLeaders = (v: Viewer, limit = 5) =>
  read(v, async (tx) => {
    const now = await clockOf(tx);
    const rows = await tx.execute(sql`select u.id, u.name, count(*)::int as n from delivery.proposal p join delivery.project pr on pr.id = p.project_id
      join auth.user u on u.id = p.owner_user_id where ${shippedBetween(monthStart(now), now)} group by u.id, u.name order by n desc, u.name limit ${limit}`);
    return { month: monthStart(now).slice(0, 7), leaders: rows.map((r): ShippedLeader => ({ userId: r.id as string, name: r.name as string, proposals: Number(r.n) })) };
  });

export const shippedNote = (n: number) => `${n} ${n === 1 ? "proposal" : "proposals"} shipped to Prod`;
