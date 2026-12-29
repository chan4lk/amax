import { sql } from "drizzle-orm";
import { withTenant, type Db } from "@amax/db";
import type { ShownStatus } from "@amax/core";
import { stalledAfter, type Sensitivity } from "@amax/core/server";
import type { WorkflowRegistry } from "./registry";
import type { Classes, Json, RunStatus, ToolCall } from "./types";

export type Masked = { masked: true; class: Sensitivity };
/** Whether the viewer may see a class of field on a run that acts for `actsFor` (002 policy). */
export type CanSee = (cls: Sensitivity, actsFor: string | null) => boolean;

export type StepView = { name: string; kind: "step" | "sleep" | "wait"; status: string; attempts: number; result: Json | Masked; error: string | Masked | null; toolCalls: ToolCall[] | Masked; costUsd: number; fireAt: string | null; waitEvent: string | null; finishedAt: string | null };
export type RunView = { id: string; workflow: string; title: string; engine: string; status: RunStatus; shown: ShownStatus; stalledSince: string | null; actsFor: string | null; startedBy: string; input: Json | Masked; output: Json | Masked; error: string | Masked | null; costUsd: number; createdAt: string; finishedAt: string | null; wakeAt: string | null; launchedAt: string | null; steps: StepView[] };

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

// Masks classified fields of an object value; a classified scalar result is masked whole.
function maskValue(value: Json, classes: Classes, see: (c: Sensitivity) => boolean): Json | Masked {
  const hidden = Object.entries(classes).filter(([, c]) => !see(c));
  if (!hidden.length || value === null) return value;
  if (typeof value !== "object" || Array.isArray(value)) return { masked: true, class: hidden[0][1] };
  const out: Record<string, Json | Masked> = { ...value };
  for (const [field, cls] of hidden) if (field in out) out[field] = { masked: true, class: cls };
  return out as Json;
}

function stepView(s: Record<string, unknown>, see: (c: Sensitivity) => boolean): StepView {
  const classes = (s.sensitive ?? {}) as Classes;
  const hidden = Object.values(classes).find((c) => !see(c));
  return {
    name: s.name as string, kind: s.kind as StepView["kind"], status: s.status as string, attempts: Number(s.attempts),
    result: maskValue(s.result as Json, classes, see), error: s.error && hidden ? { masked: true, class: hidden } : ((s.error as string | null) ?? null),
    toolCalls: hidden ? { masked: true, class: hidden } : (s.tool_calls as ToolCall[]),
    costUsd: Number(s.cost_usd), fireAt: iso(s.fire_at), waitEvent: (s.wait_event as string | null) ?? null, finishedAt: iso(s.finished_at),
  };
}

/**
 * 207 AC-1, AC-2: the status a run (alias r) shows on screen, worked out on read. On Postgres a lease means a worker has
 * the run, even when a woken run's stored status is still sleeping or waiting. Stalled: the lease ran out over 10 minutes
 * ago, or a running run has been due that long and no worker took it. Once a run is launched on Temporal its lease is only
 * a tick's short claim for engine work, and one left behind says nothing about the run: Temporal tracks its own workers.
 */
export const runShown = sql`case
  when r.status in ('running', 'sleeping', 'waiting') and (r.engine = 'postgres' or r.launched_at is null) and r.locked_until < now() - ${stalledAfter} then 'stalled'
  when r.status = 'running' and r.engine = 'postgres' and r.locked_until is null and r.wake_at < now() - ${stalledAfter} then 'stalled'
  when r.status = 'running' and r.engine = 'temporal' and r.launched_at is null then 'queued'
  when r.status = 'running' or (r.status in ('sleeping', 'waiting') and r.engine = 'postgres' and r.locked_until is not null) then 'running'
  when r.status in ('sleeping', 'waiting') then 'waiting'
  else r.status end`;
const executing = sql`r.status in ('running', 'sleeping', 'waiting') and ${runShown} in ('running', 'stalled')`;

export type ExecutingRun = { id: string; title: string; shown: "running" | "stalled"; startedAt: string; actsForName: string | null };

/** Runs that are executing or stalled, newest first (207 AC-3, AC-4): one read on the run_due index. */
export async function listExecuting(db: Db, registry: WorkflowRegistry, tenantId: string): Promise<ExecutingRun[]> {
  const rows = await withTenant(db, tenantId, (tx) => tx.execute(executingSql));
  return rows.map((r) => ({ id: r.id as string, title: registry.workflows.get(r.workflow as string)?.title ?? (r.workflow as string), shown: r.shown as "running" | "stalled", startedAt: iso(r.created_at)!, actsForName: (r.acts_for_name as string | null) ?? null }));
}
export const executingSql = sql`select r.id, r.workflow, r.created_at, ${runShown} as shown, u.name as acts_for_name
  from workflows.run r left join auth.user u on 'user:' || u.id::text = r.acts_for where ${executing} order by r.created_at desc`;

/** How many runs the run views show: the Scheduler screen's window and its tickets' counts. */
export const LATEST_RUNS = 50;

export async function listRuns(db: Db, registry: WorkflowRegistry, tenantId: string, see: CanSee, o: { limit?: number; status?: ShownStatus | ShownStatus[]; id?: string; screen?: boolean } = {}): Promise<RunView[]> {
  const statuses = o.status === undefined ? [] : [o.status].flat();
  // An empty status list matches no run; it never widens to every run (052 review).
  if (o.status !== undefined && !statuses.length) return [];
  return withTenant(db, tenantId, async (tx) => {
    const limit = o.limit ?? LATEST_RUNS;
    const where = o.id ? sql`r.id = ${o.id}` : statuses.length ? sql`${runShown} in (${sql.join(statuses.map((s) => sql`${s}`), sql`, `)})` : sql`true`;
    // The screen's list (207 AC-6): stalled runs first, then every executing run and the latest ones, whatever their age.
    const runs = await tx.execute(o.screen
      ? sql`select r.*, ${runShown} as shown from workflows.run r where r.id in (select r.id from workflows.run r where ${executing})
          or r.id in (select id from workflows.run order by created_at desc limit ${limit}) order by (${runShown} = 'stalled') desc, r.created_at desc`
      : sql`select r.*, ${runShown} as shown from workflows.run r where ${where} order by r.created_at desc limit ${limit}`);
    const ids = JSON.stringify(runs.map((r) => r.id));
    const steps = await tx.execute(sql`select * from workflows.step where run_id in (select jsonb_array_elements_text(${ids}::jsonb)::uuid) order by seq`);
    return runs.map((r) => {
      const def = registry.workflows.get(r.workflow as string);
      const actsFor = (r.acts_for as string | null) ?? null;
      const canSee = (c: Sensitivity) => see(c, actsFor);
      const hidden = Object.values({ ...def?.sensitive?.input, ...def?.sensitive?.output }).find((c) => !canSee(c));
      return {
        id: r.id as string, workflow: r.workflow as string, title: def?.title ?? (r.workflow as string), engine: r.engine as string, status: r.status as RunStatus,
        shown: r.shown as ShownStatus, stalledSince: r.shown === "stalled" ? iso(r.locked_until ?? r.wake_at) : null, actsFor, startedBy: r.started_by as string,
        input: maskValue(r.input as Json, def?.sensitive?.input ?? {}, canSee), output: maskValue(r.output as Json, def?.sensitive?.output ?? {}, canSee),
        error: r.error && hidden ? { masked: true, class: hidden } : ((r.error as string | null) ?? null), costUsd: Number(r.cost_usd), createdAt: iso(r.created_at)!, finishedAt: iso(r.finished_at), wakeAt: iso(r.wake_at), launchedAt: iso(r.launched_at),
        steps: steps.filter((s) => s.run_id === r.id).map((s) => stepView(s, canSee)),
      };
    });
  });
}

export const getRun = async (db: Db, registry: WorkflowRegistry, tenantId: string, runId: string, see: CanSee) =>
  (await listRuns(db, registry, tenantId, see, { id: runId, limit: 1 }))[0] ?? null;

export type ScheduleView = { id: string; name: string; title: string; description: string | null; cron: string; timezone: string | null; entity: string | null; enabled: boolean; lastError: string | null; nextRunAt: string | null; lastRunAt: string | null; lastStatus: ShownStatus | null; lastSummary: string | null };

// A run's output may carry a plain-language `summary` ("1 new risk") for the schedules table,
// unless the workflow classifies it.
function summaryOf(registry: WorkflowRegistry, workflow: string, output: Json | null) {
  if (registry.workflows.get(workflow)?.sensitive?.output?.summary) return null;
  const summary = output && typeof output === "object" && !Array.isArray(output) ? output.summary : null;
  return typeof summary === "string" ? summary : null;
}

export async function listSchedules(db: Db, registry: WorkflowRegistry, tenantId: string): Promise<ScheduleView[]> {
  const rows = await withTenant(db, tenantId, (tx) => tx.execute(sql`select s.*, e.name as entity_name, ${runShown} as last_status, r.output as last_output
    from workflows.schedule s left join core.legal_entity e on e.id = s.legal_entity_id left join workflows.run r on r.id = s.last_run_id
    order by s.name, e.name nulls first`));
  return rows.filter((s) => registry.schedules.has(s.name as string)).map((s) => {
    const def = registry.schedules.get(s.name as string)!;
    return {
      id: s.id as string, name: s.name as string, title: def.title, description: def.description ?? null, cron: s.cron as string, timezone: (s.timezone as string | null) ?? null, lastError: (s.last_error as string | null) ?? null,
      entity: (s.entity_name as string | null) ?? null, enabled: Boolean(s.enabled), nextRunAt: iso(s.next_run_at), lastRunAt: iso(s.last_run_at),
      lastStatus: (s.last_status as ShownStatus | null) ?? null, lastSummary: summaryOf(registry, def.workflow, s.last_output as Json | null),
    };
  });
}
