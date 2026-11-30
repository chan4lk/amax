import type { Horizon } from "../contracts";
import { monthName } from "./days";
import type { Pieces } from "./health-rows";
import type { Stat } from "./health-types";

type Util = { value: number | null; target: number } | null;
const HORIZON = { "90d": "next 90 days", "12m": "next 12 months" } as const;

const short = (list: string[]) => list.map((m) => monthName(m, "short")).join(", ");
/** Months with someone over 100%, then the months that were checked and are clear, so a quiet month is said, not left out. */
function overSub(p: Pieces, horizon: Horizon, months: string[]) {
  const over = p.over?.months ?? [], clear = months.filter((m) => !over.includes(m));
  if (!over.length) return HORIZON[horizon];
  return [short(over), clear.length > 3 ? `none in the other ${clear.length} months` : clear.length ? `none in ${short(clear)}` : ""].filter(Boolean).join(" · ");
}

export function statsOf(util: Util, p: Pieces, horizon: Horizon, months: string[]): Stat[] {
  const under = Boolean(util && util.value !== null && util.value < util.target);
  return [
    { key: "utilisation", label: "Utilisation", value: util?.value == null ? "–" : `${util.value}%`, sub: util ? `billable ÷ available, this month so far · target ${util.target}%` : "not visible to you", bad: under },
    { key: "over", label: "Over-allocated", value: p.over ? String(p.over.people.length) : "–", sub: overSub(p, horizon, months), bad: Boolean(p.over?.people.length) },
    { key: "timesheets", label: "Timesheets in draft", value: p.sheets ? String(p.sheets.open) : "–", sub: p.sheets ? `${p.sheets.waiting} waiting for approval · ${HORIZON[horizon]}` : "Time is not installed", bad: Boolean(p.sheets?.open) },
    { key: "certifications", label: "Certifications expiring", value: p.certs ? String(p.certs.length) : "–", sub: HORIZON[horizon], bad: false },
  ];
}
