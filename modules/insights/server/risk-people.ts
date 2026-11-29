import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { listAllocations } from "@amax/allocations/contracts";
import type { ProjectRef } from "@amax/delivery/contracts";
import { listPeople } from "@amax/hr/contracts";
import { approvedLeave } from "@amax/leave/contracts";
import { projectHours } from "@amax/time/contracts";
import type { InsightSource } from "../contracts";
import { addDays, monthEnd, shortDay } from "./days";
import { sum, weekdays, windowEnd } from "./risk-days";
import { installed } from "./read";
import type { InsightInput } from "./write";

const WINDOW = 90;

async function hoursDrop(tx: Tx, v: Viewer, projectId: string, today: string) {
  const of = async (from: string, to: string) => (await projectHours(tx, v, { from, to })).find((h) => h.projectId === projectId)?.hours ?? 0;
  const [now, before] = [await of(addDays(today, -13), today), await of(addDays(today, -27), addDays(today, -14))];
  return before > 0 && now < before * 0.75 ? Math.round((1 - now / before) * 100) : 0;
}

export async function projectRisk(tx: Tx, v: Viewer, p: ProjectRef, today: string, goLive: string | null): Promise<InsightInput | null> {
  const range = { from: addDays(today, 1), to: windowEnd(today, WINDOW, goLive) };
  if (range.to < range.from) return null;
  const plan = (await installed(tx, "allocations.allocation")) ? (await listAllocations(tx, v, { ...range, projectIds: [p.id] })).rows : [];
  const leave = plan.length && (await installed(tx, "leave.request")) ? await approvedLeave(tx, v, { ...range, personIds: plan.map((a) => a.personId) }) : [];
  const names = new Map((await listPeople(tx, v, { ids: plan.map((a) => a.personId) })).map((x) => [x.id, x.name]));
  const stretch = (a: { month: string }) => ({ from: a.month > range.from ? a.month : range.from, to: monthEnd(a.month.slice(0, 7)) < range.to ? monthEnd(a.month.slice(0, 7)) : range.to });
  const leaveIn = (id: string, from: string, to: string) => sum(leave.filter((l) => l.personId === id && l.startsOn <= to && l.endsOn >= from).map((l) => (l.halfDay ? 0.5 : weekdays(l.startsOn > from ? l.startsOn : from, l.endsOn < to ? l.endsOn : to))));
  const rows = new Map<string, { id: string; month: string; percent: number }>();
  for (const a of plan) { const k = `${a.personId}|${a.month}`; rows.set(k, { id: a.personId, month: a.month, percent: (rows.get(k)?.percent ?? 0) + a.percent }); }
  const month = [...rows.values()].map((a) => { const t = stretch(a); return { id: a.id, percent: a.percent, days: t.from <= t.to ? leaveIn(a.id, t.from, t.to) : 0, planned: t.from <= t.to ? weekdays(t.from, t.to) : 0 }; });
  const lost = sum(month.map((m) => m.days * m.percent)), planned = sum(month.map((m) => m.planned * m.percent));
  const drop = await hoursDrop(tx, v, p.id, today);
  if (!lost && !drop) return null;
  const byPerson = [...new Set(month.map((m) => m.id))].map((id) => ({
    name: names.get(id) ?? "Someone", days: sum(month.filter((m) => m.id === id).map((m) => m.days)), lost: sum(month.filter((m) => m.id === id).map((m) => m.days * m.percent)),
    when: leave.filter((l) => l.personId === id).map((l) => (l.startsOn === l.endsOn ? shortDay(l.startsOn) : `${shortDay(l.startsOn)}–${shortDay(l.endsOn)}`)),
  })).filter((x) => x.days > 0).sort((a, b) => b.lost - a.lost);
  const sources: InsightSource[] = [{ label: "allocations", evidenceRef: "/allocations" }, ...(leave.length ? [{ label: "approved leave", evidenceRef: "/leave" }] : []), ...(drop ? [{ label: "logged hours", evidenceRef: "/time" }] : [])];
  const top = byPerson[0], s = (n: number) => (n === 1 ? "" : "s");
  const body = [top ? `${top.name} · ${top.days} day${s(top.days)} away${byPerson.length > 1 ? ` +${byPerson.length - 1} more` : ""}` : "", drop ? `Hours down ${drop}%` : ""].filter(Boolean).join(" · ");
  return { kind: "risk", key: `risk:people:${p.key}`, title: p.name, body, confidence: lost && drop ? "high" : "medium", asOf: today, scope: p.legalEntityId, needs: "hr:read",
    data: { tab: "people", projectId: p.id, percent: Math.min(95, Math.max(Math.round((lost / Math.max(planned, 1)) * 100), drop)), due: p.client, action: "Ask amax", project: p.key, windowDays: WINDOW, until: range.to < addDays(today, WINDOW) ? range.to : null, drop, away: byPerson.length,
      people: byPerson.slice(0, 4).map((x) => ({ name: x.name, days: x.days, when: x.when.slice(0, 3), share: lost ? Math.round((x.lost / lost) * 100) : 0 })) }, sources };
}
