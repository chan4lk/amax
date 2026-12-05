import { githubUserIds } from "@amax/auth/git-identity";
import { can, type Viewer } from "@amax/auth";
import { listAllocations, monthOf } from "@amax/allocations/contracts";
import { listProjectRefs, managedProjectIds } from "@amax/delivery/contracts";
import { listPeople, type PersonRef } from "@amax/hr/contracts";
import type { Tx } from "@amax/db";
import { hasModule } from "@amax/core/server";
import { sql } from "drizzle-orm";
import { EVERYONE, read, REMIND } from "./context";
import { githubAppStatus } from "./read";

/** 164 review round 1: HR, Delivery and Allocations are optional; each counts only when installed here and its table is there. */
const on = async (tx: Tx, id: string, table: string) => hasModule(id, Boolean((await tx.execute(sql`select to_regclass(${table}) is not null as on`))[0]?.on));

/**
 * Final pass: whether amax could tell at all. A check that couldn't run is never "nobody is missing": the list says
 * why, and a reminder is refused with that reason.
 */
export type MissingAnswer = { ran: true; people: Missing[] } | { ran: false; reason: string };
export const NOT_READY = "The workspace's GitHub app isn't ready, so nobody can connect GitHub yet; an Admin sets it up in Settings · Integrations";
const NO_HR = "amax can't tell who hasn't connected GitHub: HR isn't installed here";
const NO_TEAMS = "amax can't tell who is on your projects: Delivery and Allocations must both be installed";

export type Missing = { personId: string; userId: string; name: string; employeeNo: string; joinedOn: string | null; projects: string[] };

/** 164 AC-4: the people whose GitHub state the viewer answers for: everyone for an Admin, else, for a PM, those allocated this month to a project they manage. */
async function answersFor(tx: Tx, v: Viewer): Promise<{ ids: string[] | null; projects: Map<string, string[]> } | null> {
  if (can(v, EVERYONE)) return { ids: null, projects: new Map() };
  if (!can(v, REMIND)) return { ids: [], projects: new Map() };
  if (!(await on(tx, "delivery", "delivery.project")) || !(await on(tx, "allocations", "allocations.allocation"))) return null;
  // Review round 1: only the active projects they manage (listProjectRefs' set); one on hold or closed names nobody.
  const names = new Map((await listProjectRefs(tx)).map((p) => [p.id, p.name]));
  const managed = (await managedProjectIds(tx, v.userId)).filter((id) => names.has(id));
  if (!managed.length) return { ids: [], projects: new Map() };
  const month = monthOf(new Date().toISOString());
  const { rows } = await listAllocations(tx, v, { from: month, to: month, projectIds: managed });
  const projects = new Map<string, string[]>();
  for (const r of rows) {
    const name = r.projectId ? names.get(r.projectId) : undefined;
    if (name && !projects.get(r.personId)?.includes(name)) projects.set(r.personId, [...(projects.get(r.personId) ?? []), name]);
  }
  return { ids: [...projects.keys()], projects };
}

const byLongest = (a: PersonRef, b: PersonRef) => (a.joinedOn ?? "9999").localeCompare(b.joinedOn ?? "9999") || a.name.localeCompare(b.name);

/** 164 AC-4, AC-5: active people with an account and no GitHub login, other than the viewer, longest-joined first. */
export async function missingFor(tx: Tx, v: Viewer): Promise<MissingAnswer> {
  if (!(await on(tx, "hr", "hr.person"))) return { ran: false, reason: NO_HR };
  const scope = await answersFor(tx, v);
  if (!scope) return { ran: false, reason: NO_TEAMS };
  const { ids, projects } = scope;
  if (ids && !ids.length) return { ran: true, people: [] };
  const linked = await githubUserIds(tx);
  const people = await listPeople(tx, v, { status: ["active"], ...(ids ? { ids } : {}) });
  return { ran: true, people: people.filter((p): p is PersonRef & { userId: string } => !!p.userId && p.userId !== v.userId && !linked.has(p.userId)).sort(byLongest)
    .map((p) => ({ personId: p.id, userId: p.userId, name: p.name, employeeNo: p.employeeNo, joinedOn: p.joinedOn, projects: projects.get(p.id) ?? [] })) };
}

/** Final pass (119 AC-2): nobody is asked to connect while the app isn't ready, by the Overview, the list or a reminder. */
export const appReady = async (v: Viewer) => (await githubAppStatus(v)).state === "ready";

export async function whoIsMissing(v: Viewer): Promise<MissingAnswer> {
  if (!(await appReady(v))) return { ran: false, reason: NOT_READY };
  return read(v, (tx) => missingFor(tx, v));
}

/** The list tool: the people, or, when amax couldn't tell, why (never an empty list). */
export const peopleWithoutGitHub = async (v: Viewer) => {
  const a = await whoIsMissing(v);
  return a.ran ? a.people : { unavailable: a.reason };
};
