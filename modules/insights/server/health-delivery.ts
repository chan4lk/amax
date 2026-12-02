import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import type { Horizon } from "../contracts";
import type { Delivery, Level, ProjectRow } from "./health-types";
import { horizonDays, moduleOn } from "./health-scope";
import { liveInsights } from "./store";

export const levelOf = (percent: number): Level => (percent >= 60 ? "bad" : percent >= 25 ? "warn" : "ok");

export async function delivery(tx: Tx, v: Viewer, horizon: Horizon): Promise<Delivery> {
  const reach = horizonDays(horizon);
  if (!(await moduleOn(tx, "delivery", "delivery.project"))) return { state: "off", rows: [], onTrack: 0, tight: 0, behind: 0, stale: 0 };
  const risks = (await liveInsights(tx, v, { kind: "risk", horizon })).filter((i) => i.data.tab === "delivery" && Number(i.data.daysLeft) <= reach);
  const rows = risks.map((i): ProjectRow => {
    const percent = Number(i.data.percent) || 0, left = Number(i.data.daysLeft) || 0, need = i.data.needed == null ? null : Number(i.data.needed);
    const late = need === null ? null : Math.ceil(Math.max(need - left, 0));
    return { id: String(i.data.project ?? i.id), name: i.title, percent, late, goLive: String(i.data.goLive ?? ""), level: levelOf(percent), stale: i.data.stale === true };
  }).sort((a, b) => b.percent - a.percent);
  return { state: "ok", rows, onTrack: rows.filter((r) => r.level === "ok").length, tight: rows.filter((r) => r.level === "warn").length, behind: rows.filter((r) => r.level === "bad").length, stale: rows.filter((r) => r.stale).length };
}
