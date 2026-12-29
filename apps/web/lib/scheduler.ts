import { logError, schedulerStatus, type SchedulerStatus } from "@amax/core/server";
import type { Db } from "@amax/db";

/** The scheduler's status, or "unavailable" when it couldn't be read: a failed check never looks like a running scheduler. */
export type SchedulerState = SchedulerStatus | "unavailable";

export async function readScheduler(db: Db | null | undefined): Promise<SchedulerState> {
  if (!db) return "unavailable";
  try {
    return await schedulerStatus(db);
  } catch (e) {
    logError("scheduler.status", e);
    return "unavailable";
  }
}

/**
 * Whether the run only moves at the scheduler's next tick after this action. On Postgres a tick picks up every retried or
 * resumed run. On Temporal a retry launches the run at once and a resume signals it, but a run that was never launched
 * has nothing to signal, so a tick launches it.
 */
const waitsForTick = (action: string, run: { engine: string; launchedAt: string | null }) =>
  run.engine === "postgres" ? action === "retry" || action === "resume" : action === "resume" && !run.launchedAt;

/** 207 AC-8: what the confirm card and the answer say about the scheduler, or null when there is nothing to say. */
export function schedulerNote(action: string, run: { engine: string; launchedAt: string | null }, state: SchedulerState): string | null {
  if (!waitsForTick(action, run)) return null;
  if (state === "unavailable") return "Couldn't check whether the scheduler is running. The run moves only while it is.";
  return state.running ? null : "The scheduler isn't running, so the run moves once it is back.";
}
