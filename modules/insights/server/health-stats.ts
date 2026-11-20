import type { Horizon } from "../contracts";
import { monthName } from "./days";
import type { Pieces } from "./health-rows";
import type { Stat } from "./health-types";

type Util = { value: number | null; target: number } | null;
const HORIZON = { "90d": "next 90 days", "12m": "next 12 months" } as const;

export function statsOf(util: Util, p: Pieces, horizon: Horizon): Stat[] {
  const under = Boolean(util && util.value !== null && util.value < util.target);
  return [
    { key: "utilisation", label: "Utilisation", value: util?.value == null ? "–" : `${util.value}%`, sub: util ? `target ${util.target}%` : "not visible to you", bad: under },
    { key: "over", label: "Over-allocated", value: p.over ? String(p.over.people.length) : "–", sub: p.over?.months.length ? p.over.months.map((m) => monthName(m, "short")).join(", ") : HORIZON[horizon], bad: Boolean(p.over?.people.length) },
    { key: "timesheets", label: "Timesheets open", value: p.sheets ? String(p.sheets.open) : "–", sub: p.sheets ? `last week · ${p.sheets.waiting} waiting for approval` : "Time is not installed", bad: Boolean(p.sheets?.open) },
    { key: "certifications", label: "Certifications expiring", value: p.certs ? String(p.certs.length) : "–", sub: "next 90 days", bad: false },
  ];
}
