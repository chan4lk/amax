import { sql } from "drizzle-orm";
import type { OverviewLeader } from "@amax/core";
import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { logError } from "@amax/core/server";
import { currentDay } from "@amax/delivery/contracts";
import { hoursVisibleTo } from "../contracts";
import { read } from "./read";

export type MonthLeader = { userId: string; name: string; hours: number; agentHours: number };
const tidy = (x: number) => Math.round(x * 100) / 100;
const lastDay = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);

/**
 * 160 AC-3, AC-4: who logged the most hours in a month (`YYYY-MM`): every live entry dated in it, drafts included, agents'
 * hours for the person counted (Q4), only where hoursVisibleTo lets the viewer see them. Ties by the latest entry, then name.
 */
async function monthLeaders(tx: Tx, v: Viewer, month: string, today: string, limit: number): Promise<MonthLeader[]> {
  const from = `${month}-01`, to = [lastDay(month), today].sort()[0];
  const rows = await tx.execute(sql`select e.user_id, w.person_name, to_char(e.day, 'YYYY-MM-DD') as day, sum(e.hours) as hours,
      coalesce(sum(e.hours) filter (where e.source = 'agent'), 0) as agent, max(e.created_at) as latest
    from time.entry e join time.week w on w.id = e.week_id
    where e.day between ${from}::date and ${to}::date and e.deleted_at is null group by e.user_id, w.person_name, e.day`);
  const sees = await hoursVisibleTo(tx, v, { userIds: rows.map((r) => r.user_id as string), from, to });
  const by = new Map<string, MonthLeader & { latest: string }>();
  for (const r of rows.filter((x) => sees(x.user_id as string, x.day as string))) {
    const id = r.user_id as string, latest = new Date(r.latest as string).toISOString();
    const p = by.get(id) ?? { userId: id, name: r.person_name as string, hours: 0, agentHours: 0, latest };
    p.hours += Number(r.hours); p.agentHours += Number(r.agent); if (latest > p.latest) p.latest = latest;
    by.set(id, p);
  }
  return [...by.values()].sort((a, b) => tidy(b.hours) - tidy(a.hours) || b.latest.localeCompare(a.latest) || a.name.localeCompare(b.name)).slice(0, limit)
    .map(({ latest: _, ...p }) => ({ ...p, hours: tidy(p.hours), agentHours: tidy(p.agentHours) }));
}

/**
 * 160 AC-3, AC-7: a month's hours leaders, top 5; also get_hours_leaders. Review rounds 1 and 2: the window is Shipped's,
 * from the 1st of the month of Delivery's clock day up to that day, so entries dated after it don't count.
 */
export const leadersAt = async (tx: Tx, v: Viewer, a: { month?: string }, limit: number) => {
  const today = await currentDay(tx);
  const month = a.month ?? today.slice(0, 7);
  return { month, leaders: await monthLeaders(tx, v, month, today, limit) };
};

export const hoursLeaders = (v: Viewer, a: { month?: string } = {}, limit = 5) => read(v, (tx) => leadersAt(tx, v, a, limit));

const note = (hours: number, agents: number) => `${hours} h logged this month${agents ? `, ${agents} h by agents for them` : ""}`;

/** 160 AC-3, AC-5, AC-6: Time's tab for Delivery performance, joined by `group`; a failed read says so in the tab. */
export async function hoursLeader(v: Viewer): Promise<{ group: string; leader: OverviewLeader }> {
  const pin = { label: "Hours leaders this month", tool: "get_hours_leaders", args: {} };
  const leader = { tab: "Time", empty: "No hours logged this month", pin };
  try {
    const top = (await hoursLeaders(v, {}, 1)).leaders[0];
    return { group: "delivery.performance", leader: { ...leader, person: top ? { name: top.name, note: note(top.hours, top.agentHours) } : null } };
  } catch (e) {
    logError("overview time leader", e);
    return { group: "delivery.performance", leader: { ...leader, person: null, failed: true } };
  }
}
