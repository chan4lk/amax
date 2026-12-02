import type { Tx } from "@amax/db";
import { canEver, type Viewer } from "@amax/auth";
import { listPeople } from "@amax/hr/contracts";
import { reviewStatus } from "@amax/it-access/contracts";
import { expiringCertifications } from "@amax/learning/contracts";
import { openChecklists } from "@amax/onboarding/contracts";
import { listOpenRoles } from "@amax/recruitment/contracts";
import type { Horizon } from "../contracts";
import { addDays } from "./days";
import { horizonDays, moduleOn } from "./health-scope";
import { installed } from "./read";

export type Cert = { id: string; name: string; person: string; on: string };
export type Mover = { id: string; name: string; on: string; kind: "joins" | "leaves" };
const DAY = 86_400_000;

export async function certs(tx: Tx, v: Viewer, today: string, horizon: Horizon = "90d"): Promise<Cert[] | null> {
  if (!(await moduleOn(tx, "learning", "learning.certification"))) return null;
  const people = new Map((await listPeople(tx, v, { on: today })).map((p) => [p.id, p.name]));
  return (await expiringCertifications(tx, today, addDays(today, horizonDays(horizon))))
    .filter((c) => people.has(c.personId) && c.expiresOn)
    .map((c) => ({ id: c.id, name: c.name, person: people.get(c.personId)!, on: c.expiresOn! }));
}

export async function accessReview(tx: Tx, v: Viewer, today: string) {
  if (!(await moduleOn(tx, "it-access", "it_access.account"))) return null;
  const s = await reviewStatus(tx, v, addDays(today, -90));
  if (!s) return null;
  const days = s.lastReviewOn ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${s.lastReviewOn}T00:00:00Z`)) / DAY) : null;
  return { accounts: s.accounts, reviewed: s.reviewedSince, days };
}

export async function backlog(tx: Tx, v: Viewer) {
  if (!canEver(v, "onboarding:read") || !(await moduleOn(tx, "onboarding", "onboarding.checklist"))) return null;
  const open = await openChecklists(tx);
  return { joiners: open.filter((c) => c.kind === "joiner").length, leavers: open.filter((c) => c.kind === "leaver").length };
}

export async function roles(tx: Tx, v: Viewer) {
  if (!canEver(v, "recruitment:read") || !(await moduleOn(tx, "recruitment", "recruitment.role"))) return null;
  const open = await listOpenRoles(tx, v);
  return { roles: open.length, openings: open.reduce((n, r) => n + r.openings, 0) };
}

export async function movers(tx: Tx, v: Viewer, today: string): Promise<Mover[]> {
  const until = addDays(today, 30);
  const people = await listPeople(tx, v, { status: ["joining", "active"] });
  const joins = people.filter((p) => p.joinedOn && p.joinedOn > today && p.joinedOn <= until).map((p): Mover => ({ id: `join-${p.id}`, name: p.name, on: p.joinedOn!, kind: "joins" }));
  const leaves = people.filter((p) => p.leftOn && p.leftOn > today && p.leftOn <= until).map((p): Mover => ({ id: `leave-${p.id}`, name: p.name, on: p.leftOn!, kind: "leaves" }));
  return [...joins, ...leaves];
}
