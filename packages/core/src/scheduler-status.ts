import { sql } from "drizzle-orm";
import type { Db, Tx } from "@amax/db";
import { STALLED_AFTER_MINUTES } from "./shown-status";

export const stalledAfter = sql`make_interval(mins => ${STALLED_AFTER_MINUTES}::int)`;

/** Records that a tick started (207 AC-7). One row for the whole deployment: every tenant shares the scheduler. */
export const recordTick = (db: Db) => db.execute(sql`insert into core.scheduler_tick (id, ticked_at) values (true, now())
  on conflict (id) do update set ticked_at = excluded.ticked_at`);

export type SchedulerStatus = { running: boolean; lastTickAt: string | null };

/** Whether a tick has started in the last 10 minutes. It is worked out on read, so it needs no tick or worker. */
export async function schedulerStatus(db: Db): Promise<SchedulerStatus> {
  const [row] = await db.execute(sql`select ticked_at, ticked_at >= now() - ${stalledAfter} as running from core.scheduler_tick`);
  return { running: Boolean(row?.running), lastTickAt: row ? new Date(row.ticked_at as string).toISOString() : null };
}

/** A core.job row's shown status (207 AC-1, AC-2); null for a job that isn't due yet. A held lease means it is executing. */
export const jobShown = sql`case
  when j.status = 'done' then 'completed'
  when j.status = 'failed' then 'failed'
  when j.locked_until < now() and j.run_at < now() - ${stalledAfter} then 'stalled'
  when j.locked_until >= now() then 'running'
  when j.run_at <= now() then 'queued' end`;

export type StalledJob = { id: string; name: string; status: "stalled"; attempts: number; lastError: string | null; dueAt: string };

export type StalledJobs = { total: number; jobs: StalledJob[] };

/** The tenant's stalled module jobs: how many there are, and the 50 longest overdue. `id` narrows it to one, for its pin. */
export async function listStalledJobs(tx: Tx, id?: string): Promise<StalledJobs> {
  const rows = await tx.execute(sql`select count(*) over ()::int as total, j.id, j.name, j.attempts, j.last_error, j.run_at from core.job j
    where j.status = 'pending' and ${jobShown} = 'stalled' and ${id ? sql`j.id = ${id}` : sql`true`} order by j.run_at limit 50`);
  return { total: Number(rows[0]?.total ?? 0), jobs: rows.map((r) => ({ id: r.id as string, name: r.name as string, status: "stalled", attempts: Number(r.attempts), lastError: (r.last_error as string | null) ?? null, dueAt: new Date(r.run_at as string).toISOString() })) };
}
