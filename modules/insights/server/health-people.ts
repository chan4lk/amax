import type { Tx } from "@amax/db";
import { canEver, type Viewer } from "@amax/auth";
import { capacityIn, isOver, personMonthTotals } from "@amax/allocations/contracts";
import { contextFor } from "@amax/core/server";
import { listEmploymentPeriods, listPeople } from "@amax/hr/contracts";
import { dealsClosing, pipelineTotals } from "@amax/presales/contracts";
import { utilisation, utilisationTarget } from "@amax/reports/contracts";
import { isoWeekOf, weekTotals, type IsoWeek } from "@amax/time/contracts";
import type { Horizon } from "../contracts";
import { addDays, monthEnd } from "./days";
import { grouped, monthStart, wide, horizonDays } from "./health-scope";
import { freeByMonth, lookBackDays } from "./health-free";
import type { Spare } from "./health-types";
import { moduleOn } from "./health-scope";

const range = (months: string[]) => ({ from: `${months[0]}-01`, to: monthEnd(months.at(-1)!) });

export async function utilisationStat(tx: Tx, v: Viewer, today: string) {
  if (!(await moduleOn(tx, "reports", "reports.logged_hours")) || !canEver(v, "reports:read")) return null;
  const { team } = await utilisation(tx, v, { from: monthStart(today), to: today });
  return { value: team.utilisation, target: await utilisationTarget(tx, v) };
}

export async function overAllocated(tx: Tx, v: Viewer, months: string[]) {
  if (!(await moduleOn(tx, "allocations", "allocations.allocation"))) return null;
  const over = (await personMonthTotals(tx, v, range(months))).rows.filter((r) => isOver(r.percent, r.capacity));
  const people = await listPeople(tx, v, { ids: [...new Set(over.map((r) => r.personId))] });
  return { people: people.map((p) => p.name), months: [...new Set(over.map((r) => r.month.slice(0, 7)))].sort() };
}

export async function timesheets(tx: Tx, v: Viewer, today: string, horizon: Horizon) {
  if (!(await moduleOn(tx, "time", "time.week"))) return null;
  const days = horizonDays(horizon), weeks = new Map<string, IsoWeek>();
  for (const d of lookBackDays(today, days, addDays)) { const w = isoWeekOf(new Date(`${d}T00:00:00Z`)); weeks.set(`${w.year}-${w.week}`, w); }
  const sheets = (await Promise.all([...weeks.values()].map((w) => weekTotals(tx, v, w)))).flat();
  return { span: `last ${days} days`, open: sheets.filter((w) => w.status === "draft" || w.status === "rejected").length, waiting: sheets.filter((w) => w.status === "submitted").length };
}

export async function spare(tx: Tx, v: Viewer, today: string, months: string[]): Promise<Spare> {
  if (!(await moduleOn(tx, "allocations", "allocations.allocation"))) return { state: "off", months: [], spare: [], pipeline: null, deals: [] };
  const totals = (await personMonthTotals(tx, v, range(months))).rows;
  const staff = wide(v) ? await listPeople(tx, v, { on: today, status: ["active", "joining"] }) : [...new Set(totals.map((t) => t.personId))].map((id) => ({ id, joinedOn: null, leftOn: null }));
  const periods = await listEmploymentPeriods(tx, contextFor.job(v.tenantId, "insights.capacity"), staff.map((p) => p.id));
  const free = freeByMonth(staff, totals, months, (id, m) => capacityIn(periods.filter((x) => x.personId === id), m));
  const open = canEver(v, "presales:read") ? await pipelineTotals(tx) : null;
  const pipeline = open ? `${open.count} open, ${open.weighted.currency} ${grouped(Number(open.weighted.amount))} weighted` : null;
  const closing = canEver(v, "presales:read") ? await dealsClosing(tx, range(months)) : [];
  const deals = closing.map((d) => ({ id: d.id, number: d.number, title: d.title, client: d.client, month: d.expectedClose.slice(0, 7), close: d.expectedClose, chance: d.winChance, days: d.estimateDays, competing: d.competing }));
  return { state: "ok", months, spare: free, pipeline, deals };
}
