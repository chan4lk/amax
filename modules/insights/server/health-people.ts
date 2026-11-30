import type { Tx } from "@amax/db";
import { canEver, type Viewer } from "@amax/auth";
import { personMonthTotals } from "@amax/allocations/contracts";
import { listPeople } from "@amax/hr/contracts";
import { dealsClosing, pipelineTotals } from "@amax/presales/contracts";
import { utilisation, utilisationTarget } from "@amax/reports/contracts";
import { isoWeekOf, weekTotals, type IsoWeek } from "@amax/time/contracts";
import type { Horizon } from "../contracts";
import { addDays, monthEnd } from "./days";
import { grouped, monthStart, wide } from "./health-scope";
import type { Spare } from "./health-types";
import { installed } from "./read";

const range = (months: string[]) => ({ from: `${months[0]}-01`, to: monthEnd(months.at(-1)!) });

export async function utilisationStat(tx: Tx, v: Viewer, today: string) {
  if (!(await installed(tx, "reports.logged_hours")) || !canEver(v, "reports:read")) return null;
  const { team } = await utilisation(tx, v, { from: monthStart(today), to: today });
  return { value: team.utilisation, target: await utilisationTarget(tx, v) };
}

export async function overAllocated(tx: Tx, v: Viewer, months: string[]) {
  if (!(await installed(tx, "allocations.allocation"))) return null;
  const over = (await personMonthTotals(tx, v, range(months))).rows.filter((r) => r.percent > 100);
  const people = await listPeople(tx, v, { ids: [...new Set(over.map((r) => r.personId))] });
  return { people: people.map((p) => p.name), months: [...new Set(over.map((r) => r.month.slice(0, 7)))].sort() };
}

export async function timesheets(tx: Tx, v: Viewer, today: string, horizon: Horizon) {
  if (!(await installed(tx, "time.week"))) return null;
  const end = addDays(today, horizon === "12m" ? 365 : 90), weeks = new Map<string, IsoWeek>();
  for (let d = today; d <= end; d = addDays(d, 7)) { const w = isoWeekOf(new Date(`${d}T00:00:00Z`)); weeks.set(`${w.year}-${w.week}`, w); }
  const sheets = (await Promise.all([...weeks.values()].map((w) => weekTotals(tx, v, w)))).flat();
  return { week: isoWeekOf(new Date(`${today}T00:00:00Z`)).week, open: sheets.filter((w) => w.status === "draft" || w.status === "rejected").length, waiting: sheets.filter((w) => w.status === "submitted").length };
}

export async function spare(tx: Tx, v: Viewer, today: string, months: string[]): Promise<Spare> {
  if (!(await installed(tx, "allocations.allocation"))) return { state: "off", months: [], spare: [], pipeline: null, deals: [] };
  const totals = (await personMonthTotals(tx, v, range(months))).rows;
  const staff = wide(v) ? await listPeople(tx, v, { on: today, status: ["active"] }) : [...new Set(totals.map((t) => t.personId))].map((id) => ({ id, joinedOn: null, leftOn: null }));
  const here = (p: { joinedOn: string | null; leftOn: string | null }, m: string) => (!p.joinedOn || p.joinedOn.slice(0, 7) <= m) && (!p.leftOn || p.leftOn.slice(0, 7) >= m);
  const used = (id: string, m: string) => totals.filter((t) => t.personId === id && t.month.slice(0, 7) === m).reduce((n, t) => n + t.percent, 0);
  const planned = (m: string) => totals.some((t) => t.month.slice(0, 7) === m);
  const free = months.map((m) => (planned(m) ? Math.round(staff.filter((p) => here(p, m)).reduce((n, p) => n + Math.max(0, 100 - used(p.id, m)), 0) / 10) / 10 : null));
  const open = canEver(v, "presales:read") ? await pipelineTotals(tx) : null;
  const pipeline = open ? `${open.count} open, ${open.weighted.currency} ${grouped(Number(open.weighted.amount))} weighted` : null;
  const closing = canEver(v, "presales:read") ? await dealsClosing(tx, range(months)) : [];
  const deals = closing.map((d) => ({ number: d.number, title: d.title, client: d.client, month: d.expectedClose.slice(0, 7), close: d.expectedClose, chance: d.winChance, days: d.estimateDays, competing: d.competing }));
  return { state: "ok", months, spare: free, pipeline, deals };
}
