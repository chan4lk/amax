import { PinButton } from "@amax/ui";
import { whenLabel } from "../../lib/cron-label";
import type { SchedulerState } from "../../lib/scheduler";

/** 207 AC-7: says when no tick has started for 10 minutes, or that this couldn't be checked; null is a viewer it isn't checked for. */
export function SchedulerNotice({ status }: { status: SchedulerState | null }) {
  if (!status || (status !== "unavailable" && status.running)) return null;
  return (
    <div className="card pinnable scheduler-notice" role="status">
      {status === "unavailable"
        ? <p><b>Scheduler status unavailable.</b> amax couldn&apos;t check whether the scheduler is running.</p>
        : <p><b>Scheduler not running.</b> {status.lastTickAt ? `The last tick was at ${whenLabel(status.lastTickAt, "UTC")} UTC.` : "No tick has been recorded yet."} Scheduled jobs, and runs that wait for it, won&apos;t move until it is back.</p>}
      <PinButton inline pin={{ label: "Scheduler status", tool: "get_scheduler_status", args: {} }} />
    </div>
  );
}
