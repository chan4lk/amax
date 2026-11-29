import type { ProjectRef, ProjectSchedule } from "@amax/delivery/contracts";
import { addDays, shortDay } from "./days";
import { gap } from "./risk-days";
import type { InsightInput } from "./write";

const headline = (pace: number, short: number, finish: string) => {
  const late = Math.ceil(short);
  if (pace === 0) return "Nothing finished yet.";
  if (short <= 0) return `On time, ${Math.floor(-short)} days to spare.`;
  return `${late} day${late === 1 ? "" : "s"} late. Done about ${finish}.`;
};

export function deliveryRisk(p: ProjectRef, s: ProjectSchedule, today: string, trend: string): InsightInput | null {
  if (!s.goLiveDate || !s.sprintStart || s.goLiveDate < today || !s.tasksLeft) return null;
  const since = Math.max(gap(s.sprintStart, today), 1), daysLeft = gap(today, s.goLiveDate), pace = s.sprintDone / since;
  const needed = pace > 0 ? s.tasksLeft / pace : Infinity;
  const percent = needed === Infinity ? 95 : Math.min(95, Math.max(0, Math.round((1 - daysLeft / needed) * 100)));
  const finishOn = pace > 0 ? addDays(today, Math.ceil(needed)) : null;
  return {
    kind: "risk", key: `risk:delivery:${p.key}`, title: p.name, body: headline(pace, needed - daysLeft, finishOn ? shortDay(finishOn) : ""),
    confidence: since >= 5 ? "high" : "medium", asOf: today, scope: p.legalEntityId,
    data: { tab: "delivery", percent, trend, due: `Live on ${shortDay(s.goLiveDate)}`, action: "Ask amax", project: p.key, daysLeft, tasksLeft: s.tasksLeft,
      pace: Math.round(pace * 100) / 100, needed: pace > 0 ? Math.round(needed * 10) / 10 : null, goLive: s.goLiveDate, finishOn },
    sources: [{ label: "sprint and proposals in Projects", evidenceRef: `/delivery/p/${p.key}` }],
  };
}
