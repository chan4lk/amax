// 207 AC-1, AC-2: what a run's or module job's status is called on screen. The rules that derive it are SQL, next to
// each table's reads (runShown in @amax/workflows, jobShown here in core), so every read uses the database's one clock.

/** How long past its lease a run or job counts as stalled, and how long without a tick means the scheduler has stopped. */
export const STALLED_AFTER_MINUTES = 10;

export const SHOWN_STATUSES = ["stalled", "queued", "running", "waiting", "paused", "completed", "failed", "cancelled"] as const;
export type ShownStatus = (typeof SHOWN_STATUSES)[number];

export const SHOWN_LABEL: Record<ShownStatus, string> = {
  stalled: "Stalled", queued: "Queued", running: "Running", waiting: "Waiting", paused: "Paused", completed: "Completed", failed: "Failed", cancelled: "Cancelled",
};
