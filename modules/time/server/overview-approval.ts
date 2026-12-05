import type { OverviewWaiting } from "@amax/core";
import { round1 } from "./read";
import type { TeamRow } from "./team";
import { weekStart, type IsoWeek } from "../week";
import { weekLabel } from "./sheet";

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** The share of hours, in whole percent (the one copy the Overview uses). */
export const pct = (part: number, all: number) => (all ? Math.round((part / all) * 100) : 0);

/**
 * 164 AC-1, AC-2: one submitted timesheet the viewer may approve, as its own approval row: the person and week, its
 * Monday-to-Sunday period, hours and agent share, waiting since it was submitted, pinned to that person-week.
 */
export function approvalRow(w: IsoWeek, key: string, r: TeamRow): OverviewWaiting {
  const from = weekStart(w);
  const to = new Date(from.getTime() + 6 * 86_400_000);
  const short = key.replace(/^\d{4}-/, "");
  const label = weekLabel(r.personName, key);
  return {
    id: `time:${r.weekId}`, group: "approval", title: label, context: `${day(from)} – ${day(to)}`,
    detail: `${round1(r.total)} h, ${pct(r.agentHours, r.total)}% from agents · Submitted`, raisedBy: "Time", agent: false,
    since: r.submittedAt ?? from.toISOString(), action: "Review", prompt: `Review ${r.personName}'s ${short} timesheet`,
    pin: { label, tool: "get_person_week", args: { weekId: r.weekId } },
  };
}
