import { monthName, shortDay } from "./days";
import { plural } from "./health-scope";
import type { Attention, Coming, Delivery, Level } from "./health-types";
import type { Cert, Mover } from "./health-attention";

export type Pieces = {
  delivery: Delivery;
  over: { people: string[]; months: string[] } | null;
  sheets: { week: number; open: number; waiting: number } | null;
  certs: Cert[] | null;
  review: { accounts: number; reviewed: number; days: number | null } | null;
  backlog: { joiners: number; leavers: number } | null;
  roles: { roles: number; openings: number } | null;
  movers: Mover[];
};

const ORDER: Record<Level, number> = { bad: 0, warn: 1, ok: 2 };
const months = (list: string[]) => list.map((m) => monthName(m, "short")).join(", ");

export function attentionRows(p: Pieces): Attention[] {
  const rows: Attention[] = [];
  if (p.over?.people.length) rows.push({ id: "over", part: "over", level: "bad", text: `${plural(p.over.people.length, "person", "people")} over 100%`, detail: `${p.over.people.slice(0, 3).join(", ")} · ${months(p.over.months)}` });
  for (const r of p.delivery.rows.filter((x) => x.flag).slice(0, 3)) {
    const over = r.flag === "over";
    rows.push({ id: `project-${r.id}`, part: "delivery", level: over ? "bad" : "warn", text: `${r.name} ${Math.abs(r.drift)}% ${over ? "over" : "behind"} plan`, detail: `${r.logged} h logged against ${r.planned} h planned` });
  }
  if (p.sheets?.open) rows.push({ id: "open-sheets", part: "timesheets", level: "bad", text: `${plural(p.sheets.open, "timesheet")} not submitted`, detail: `week ${p.sheets.week}` });
  if (p.sheets?.waiting) rows.push({ id: "waiting-sheets", part: "timesheets", level: "warn", text: `${plural(p.sheets.waiting, "timesheet")} waiting for approval`, detail: `week ${p.sheets.week}` });
  if (p.certs?.length) rows.push({ id: "certs", part: "certifications", level: "warn", text: `${plural(p.certs.length, "certification")} expire within 90 days`, detail: p.certs.slice(0, 2).map((c) => `${c.person}, ${shortDay(c.on)}`).join(" · ") });
  if (p.review && (p.review.days === null || p.review.days > 30)) rows.push({ id: "review", part: "attention", level: "warn", text: p.review.days === null ? "No access review on record" : `Last access review ${p.review.days} days ago`, detail: `${p.review.reviewed} of ${p.review.accounts} accounts reviewed in 90 days` });
  const open = p.backlog ? p.backlog.joiners + p.backlog.leavers : 0;
  if (p.backlog && open) rows.push({ id: "checklists", part: "attention", level: "warn", text: `${plural(open, "joiner or leaver checklist")} open`, detail: `${p.backlog.joiners} joiners, ${p.backlog.leavers} leavers` });
  if (p.roles?.roles) rows.push({ id: "roles", part: "attention", level: "ok", text: `${plural(p.roles.roles, "open role")}`, detail: plural(p.roles.openings, "opening") });
  return rows.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

export function comingRows(p: Pieces): Coming[] {
  const certs = (p.certs ?? []).map((c): Coming => ({ id: `cert-${c.id}`, part: "certifications", on: c.on, text: `${c.person}: ${c.name} expires`, detail: "certification" }));
  const moves = p.movers.map((m): Coming => ({ id: m.id, part: "attention", on: m.on, text: `${m.name} ${m.kind}`, detail: m.kind === "joins" ? "joiner" : "leaver" }));
  return [...certs, ...moves].sort((a, b) => a.on.localeCompare(b.on)).slice(0, 8);
}
