import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import type { Horizon } from "../contracts";
import type { Delivery, Level, ProjectRow } from "./health-types";
import { liveInsights } from "./store";

export const levelOf = (percent: number, late: number): Level => (percent >= 60 ? "bad" : percent >= 25 || late > 0 ? "warn" : "ok");

/**
 * Delivery health for the horizon: every project the daily risk scan judged against its go-live date, as the viewer may see it.
 * Looks ahead (go-live, tasks left and pace), not back at this month's logged hours. Worst first.
 */
export async function delivery(tx: Tx, v: Viewer, horizon: Horizon): Promise<Delivery> {
  const reach = horizon === "12m" ? 365 : 90;
  const risks = (await liveInsights(tx, v, { kind: "risk", horizon })).filter((i) => i.data.tab === "delivery" && Number(i.data.daysLeft) <= reach);
  const rows = risks.map((i): ProjectRow => {
    const percent = Number(i.data.percent) || 0, left = Number(i.data.daysLeft) || 0, need = i.data.needed == null ? null : Number(i.data.needed);
    const late = need === null ? left : Math.ceil(Math.max(need - left, 0));
    return { id: String(i.data.project ?? i.id), name: i.title, percent, late, goLive: String(i.data.goLive ?? ""), level: levelOf(percent, late) };
  }).sort((a, b) => b.percent - a.percent);
  return { state: "ok", rows, onTrack: rows.filter((r) => r.level === "ok").length, tight: rows.filter((r) => r.level === "warn").length, behind: rows.filter((r) => r.level === "bad").length };
}
