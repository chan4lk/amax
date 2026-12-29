import type { AgentActivity, ListedRun } from "../../lib/agent-activity";
import { runHref } from "../../lib/run-link";
import { PinButton } from "@amax/ui";
import { RunningBadge } from "./RunningBadge";

// How long ago, as the 001 mock writes it: minutes, then hours, then the weekday, then the date.
export function ago(iso: string, now = Date.now()) {
  const at = new Date(iso);
  const min = Math.max(0, Math.round((now - at.getTime()) / 60_000));
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h`;
  if (min < 7 * 24 * 60) return at.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** The Overview's Agent activity card (008 AC-4, 157 AC-9 to 11): what agents did, how many runs are executing or stalled (207).
 * `canOpen`: the viewer may open runs, so those runs, and lines a run wrote, link to them. */
export function ActivityFeed({ activity, running, canOpen = false }: { activity: AgentActivity; running: ListedRun[] | null; canOpen?: boolean }) {
  const { items, failed } = activity;
  // The card pin comes right after the title, a direct child of the head, so hovering the card shows it; its auto right
  // margin puts the running badge at the head's right end, as Deployments and Hours logged do.
  return (
    <div className="card pinnable">
      <div className="card-head"><h2>Agent activity</h2><PinButton inline pin={{ label: "Agent activity", tool: "list_activity", args: { agentOnly: true, limit: 10 } }} /><RunningBadge running={running} canOpen={canOpen} /></div>
      {failed.length > 0 && <p className="muted empty-line" role="status">Couldn&apos;t load agent activity from {failed.join(", ")}.</p>}
      {items.length === 0 && failed.length === 0 && <p className="muted empty-line">No agent activity yet</p>}
      {items.length > 0 && <ul className="feed">
        {items.map((i) => (
          <li key={i.id} className="pinnable">
            <span className="av ai" aria-hidden="true">AI</span>
            <div><p><span className="by">{i.by}</span> {i.text}{canOpen && i.runId && <> · <a href={runHref(i.runId)}>See the run<span className="sr"> that {i.text}</span></a></>}</p>{i.detail && <small>{i.detail}</small>}</div>
            <span className="when"><time dateTime={i.at}>{ago(i.at)}</time><PinButton pin={i.pin} /></span>
          </li>
        ))}
      </ul>}
    </div>
  );
}
