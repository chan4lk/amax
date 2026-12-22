import type { Viewer } from "@amax/auth";
import { joiningSoon, myReports, probationDue, quarterJoiners, type ListName, type Listed } from "./people-lists";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const about = (p: Listed) => [p.title, p.department].filter(Boolean).join(", ");
const line = (p: Listed, when?: string) => `- [${p.name}](/hr/p/${p.employeeNo})${about(p) ? ` · ${about(p)}` : ""}${when && p.on ? ` · ${when} ${day(p.on)}` : ""}`;
const count = (n: number, one: string, many: string) => `**${n} ${n === 1 ? one : many}**`;

async function probation(v: Viewer) {
  const due = await probationDue(v);
  if (!due.length) return { reply: "No probation reviews are due this month.", people: due };
  return { reply: [`${count(due.length, "probation review is", "probation reviews are")} due this month:`, ...due.map((p) => line(p, "ends"))].join("\n"), people: due };
}

async function joiners(v: Viewer) {
  const [joined, soon] = await Promise.all([quarterJoiners(v), joiningSoon(v)]);
  const head = joined.length ? [`${count(joined.length, "person", "people")} joined this quarter:`, ...joined.map((p) => line(p, "started"))] : ["Nobody has joined this quarter yet."];
  const later = soon.length ? ["", "**Joining soon**", ...soon.map((p) => line(p, "starts"))] : [];
  return { reply: [...head, ...later].join("\n"), people: joined, joiningSoon: soon };
}

async function reports(v: Viewer) {
  const mine = await myReports(v);
  if (!mine.length) return { reply: "Nobody reports to you yet.", people: mine };
  return { reply: [`${count(mine.length, "person reports", "people report")} to you:`, ...mine.map((p) => line(p))].join("\n"), people: mine };
}

export const peopleList = (v: Viewer, list: ListName) => (list === "probation_due" ? probation(v) : list === "quarter_joiners" ? joiners(v) : reports(v));
