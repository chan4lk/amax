import { sql } from "drizzle-orm";
import { withTenant, type Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { contextFor, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { listAllocations } from "@amax/allocations/contracts";
import { KIND_LABELS, listContractRefs, type ContractRef } from "@amax/finance/contracts";
import { listProjectRefs, listProjectSchedules, type ProjectRef, type ProjectSchedule } from "@amax/delivery/contracts";
import { listPeople } from "@amax/hr/contracts";
import { approvedLeave } from "@amax/leave/contracts";
import { projectHours } from "@amax/time/contracts";
import { JOBS, type InsightSource } from "../contracts";
import { addDays, monthEnd, shortDay } from "./days";
import { installed, settingsOf } from "./read";
import { recordInsight, type InsightInput } from "./write";

// The daily project risk scan (026 T3): for each project, as its manager, the people allocated over
// the next 90 days (allocations, month by month), their approved leave (leave) and the fortnight's logged hours (time),
// all through contracts. A project with leave on its plan or hours down a quarter gets a People risk.
const WINDOW = 90;
const weekdays = (from: string, to: string) => { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) n++; return n; };
const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);

async function hoursDrop(tx: Tx, v: Viewer, projectId: string, today: string) {
  const of = async (from: string, to: string) => (await projectHours(tx, v, { from, to })).find((h) => h.projectId === projectId)?.hours ?? 0;
  const [now, before] = [await of(addDays(today, -13), today), await of(addDays(today, -27), addDays(today, -14))];
  return before > 0 && now < before * 0.75 ? Math.round((1 - now / before) * 100) : 0;
}

export async function projectRisk(tx: Tx, v: Viewer, p: ProjectRef, today: string): Promise<InsightInput | null> {
  const range = { from: addDays(today, 1), to: addDays(today, WINDOW) };
  const plan = (await installed(tx, "allocations.allocation")) ? (await listAllocations(tx, v, { ...range, projectIds: [p.id] })).rows : [];
  const leave = plan.length && (await installed(tx, "leave.request")) ? await approvedLeave(tx, v, { ...range, personIds: plan.map((a) => a.personId) }) : [];
  const names = new Map((await listPeople(tx, v, { ids: plan.map((a) => a.personId) })).map((x) => [x.id, x.name]));
  // Allocations are a percent per month, so each month inside the 90 days is worked on its own: the planned days are the working days of
  // that month inside the window times the person's percent, the lost days are their approved leave inside the same stretch times it.
  const stretch = (a: { month: string }) => ({ from: a.month > range.from ? a.month : range.from, to: monthEnd(a.month.slice(0, 7)) < range.to ? monthEnd(a.month.slice(0, 7)) : range.to });
  const leaveIn = (id: string, from: string, to: string) => sum(leave.filter((l) => l.personId === id && l.startsOn <= to && l.endsOn >= from).map((l) => (l.halfDay ? 0.5 : weekdays(l.startsOn > from ? l.startsOn : from, l.endsOn < to ? l.endsOn : to))));
  const month = plan.map((a) => { const t = stretch(a); return { id: a.personId, percent: a.percent, days: t.from <= t.to ? leaveIn(a.personId, t.from, t.to) : 0, planned: t.from <= t.to ? weekdays(t.from, t.to) : 0 }; });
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
    data: { tab: "people", percent: Math.min(95, Math.max(Math.round((lost / Math.max(planned, 1)) * 100), drop)), due: p.client, action: "Ask amax", project: p.key, windowDays: WINDOW, drop, away: byPerson.length,
      people: byPerson.slice(0, 4).map((x) => ({ name: x.name, days: x.days, when: x.when.slice(0, 3), share: lost ? Math.round((x.lost / lost) * 100) : 0 })) }, sources };
}

const gap = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const one = (n: number) => String(Math.round(n * 10) / 10);

/**
 * Delivery risk: the chance the project is not live by its production date. Pace is the sprint's finished tasks over the days since
 * it started; days needed is the tasks still open on the project's proposals over that pace; the risk is
 * 1 - days left / days needed (0 when there is enough time). No production date, a date already passed or no pace: no row.
 */
export function deliveryRisk(p: ProjectRef, s: ProjectSchedule, today: string, trend: string): InsightInput | null {
  if (!s.goLiveDate || !s.sprintStart || s.goLiveDate < today) return null;
  const since = Math.max(gap(s.sprintStart, today), 1), daysLeft = gap(today, s.goLiveDate), pace = s.sprintDone / since;
  if (!s.tasksLeft) return null;
  const needed = pace > 0 ? s.tasksLeft / pace : Infinity;
  const percent = needed === Infinity ? 95 : Math.min(95, Math.max(0, Math.round((1 - daysLeft / needed) * 100)));
  const go = shortDay(s.goLiveDate), short = needed - daysLeft, late = Math.ceil(short);
  const body = pace === 0 ? "Nothing finished yet." : short <= 0 ? `On time, ${Math.floor(-short)} days to spare.` : `${late} day${late === 1 ? "" : "s"} late. Done about ${shortDay(addDays(today, Math.ceil(needed)))}.`;
  const how = `${s.tasksLeft} tasks left. ${s.sprintDone} done in ${since} days since ${shortDay(s.sprintStart)}, so ${one(pace)} a day. That needs ${pace > 0 ? `${one(needed)} days` : "more than the time there is"}; ${daysLeft} remain until ${go}. Risk = 1 − ${daysLeft} ÷ ${pace > 0 ? one(needed) : "∞"}.`;
  const finishOn = pace > 0 ? addDays(today, Math.ceil(needed)) : null;
  return { kind: "risk", key: `risk:delivery:${p.key}`, title: p.name, body, confidence: since >= 5 ? "high" : "medium", asOf: today, scope: p.legalEntityId,
    data: { tab: "delivery", percent, trend, due: `Live on ${go}`, action: "Ask amax", project: p.key, daysLeft, tasksLeft: s.tasksLeft, pace: Math.round(pace * 100) / 100, since, needed: pace > 0 ? Math.round(needed * 10) / 10 : null, goLive: s.goLiveDate, finishOn, how },
    sources: [{ label: "sprint and proposals in Projects", evidenceRef: `/delivery/p/${p.key}` }] };
}

/**
 * Commercial: how much of the contract has been invoiced and how much is still to invoice, as shares of the contract value.
 * Only percentages are stored, never an amount, so the row says nothing a reader could not already be told in words.
 */
export function commercialRisk(p: ProjectRef, c: ContractRef, today: string): InsightInput | null {
  const value = Number(c.value);
  if (!(value > 0)) return null;
  const invoiced = Math.min(100, Math.max(0, Math.round((Number(c.invoiced) / value) * 100))), left = 100 - invoiced;
  return { kind: "risk", key: `risk:commercial:${p.key}`, title: p.name, body: `${invoiced}% invoiced. ${left}% still to invoice.`, confidence: "high", asOf: today, scope: p.legalEntityId, needs: "finance:read",
    data: { tab: "commercial", percent: invoiced, invoiced, left, kind: KIND_LABELS[c.kind], due: KIND_LABELS[c.kind], action: "Ask amax", project: p.key },
    sources: [{ label: "the contract and invoices in Finance", evidenceRef: "/finance" }] };
}

export async function scanRisks(tenantId: string) {
  const db = getRuntime().db;
  const [{ today }, projects] = await withTenant(db, tenantId, async (tx) => [await settingsOf(tx), await listProjectRefs(tx)] as const);
  let n = 0;
  const schedules = await withTenant(db, tenantId, (tx) => listProjectSchedules(tx));
  for (const p of projects.filter((x) => x.managerUserId)) {
    const sched = schedules.find((x) => x.id === p.id);
    if (!sched) continue;
    const prior = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->>'trend' as trend from insights.insight where key = ${`risk:delivery:${p.key}`} and superseded_at is null`));
    const risk = deliveryRisk(p, sched, today, (prior[0]?.trend as string | undefined) ?? "steady");
    if (risk) { await recordInsight(contextFor.job(tenantId, JOBS.riskScan, `user:${p.managerUserId}`), risk); n++; }
  }
  if (await withTenant(db, tenantId, (tx) => installed(tx, "finance.contract"))) {
    for (const p of projects.filter((x) => x.managerUserId)) {
      const ctx = contextFor.job(tenantId, JOBS.riskScan, `user:${p.managerUserId}`);
      const contract = (await withTenant(db, tenantId, (tx) => listContractRefs(tx, ctx))).find((c) => c.projectId === p.id);
      const row = contract ? commercialRisk(p, contract, today) : null;
      if (row) { await recordInsight(ctx, row); n++; }
    }
  }
  for (const p of projects.filter((x) => x.managerUserId)) {
    const v = await host().viewerFor(tenantId, p.managerUserId!);
    const risk = v ? await withTenant(db, tenantId, (tx) => projectRisk(tx, v, p, today)) : null;
    if (risk) { await recordInsight(contextFor.job(tenantId, JOBS.riskScan, `user:${p.managerUserId}`), risk); n++; }
  }
  return { summary: n ? `${n} project${n === 1 ? "" : "s"} at risk` : "No new risks" };
}
