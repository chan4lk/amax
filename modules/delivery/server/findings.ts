import { sql } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import type { Tx } from "@amax/db";
import { read } from "./queries";
import { isWithdrawn } from "./readiness";
import { invalid } from "./refusal";
import { namesFor } from "./who";

export type FindingState = "open" | "resolved" | "closed";
export type Finding = {
  id: string; ref: string; proposalId: string; proposalKey: string; projectId: string; severity: "blocker" | "major" | "minor"; class: string | null; text: string; wording: string | null; file: string | null;
  firstRound: number | null; lastRound: number | null; state: FindingState; resolvedRound: number | null;
  closedBy: string | null; closedAt: string | null; closeReason: string | null; syncedSha: string | null; withdrawn: boolean;
};
export type ReviewFindings = {
  proposalId: string; key: string; projectId: string; scope: string | null; coveredBy: string | null; rounds: number | null; syncedAt: string | null; open: number; findings: Finding[];
};

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const int = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const SELECT = sql`select f.*, p.key, p.project_id, p.withdrawn_at, p.meta from delivery.finding f join delivery.proposal p on p.id = f.proposal_id`;
const ORDER = sql`order by array_position(array['open', 'resolved', 'closed'], f.state), array_position(array['blocker', 'major', 'minor'], f.severity), f.number`;

export const refOf = (key: string, number: unknown) => `${key}-F${Number(number)}`;

async function toFindings(tx: Tx, rows: Record<string, unknown>[]): Promise<Finding[]> {
  const named = await namesFor(tx, rows.map((r) => (r.closed_by as string | null) ?? ""));
  return rows.map((r) => ({
    id: r.id as string, ref: refOf(r.key as string, r.number), proposalId: r.proposal_id as string, proposalKey: r.key as string, projectId: r.project_id as string,
    severity: r.severity as Finding["severity"], class: (r.class as string | null) ?? null, text: r.body as string, wording: (r.wording as string | null) ?? null, file: (r.file as string | null) ?? null,
    firstRound: int(r.first_round), lastRound: int(r.last_round), state: r.state as FindingState, resolvedRound: int(r.resolved_round),
    closedBy: r.closed_by ? named(r.closed_by as string) : null, closedAt: iso(r.closed_at), closeReason: (r.close_reason as string | null) ?? null,
    syncedSha: (r.synced_sha as string | null) ?? null, withdrawn: isWithdrawn(r),
  }));
}

export async function findingWhere(tx: Tx, a: { findingId?: string; ref?: string }, lock = false): Promise<Finding | null> {
  const by = a.findingId ? sql`f.id = ${a.findingId}` : sql`p.key || '-F' || f.number = ${a.ref ?? ""}`;
  const [f] = await toFindings(tx, await tx.execute(sql`${SELECT} where ${by} ${lock ? sql`for update of p, f` : sql``}`));
  return f ?? null;
}

export async function getFinding(v: Viewer, a: { findingId?: string; ref?: string }) {
  if (!a.findingId && !a.ref) throw invalid("say which finding: a findingId or a ref such as CON-012-F2");
  return read(v, (tx) => findingWhere(tx, a));
}

export async function listFindings(v: Viewer, a: { proposalId?: string; key?: string }): Promise<ReviewFindings | null> {
  if (!a.proposalId && !a.key) throw invalid("say which proposal: a proposalId or a key");
  return read(v, async (tx) => {
    const [p] = await tx.execute(sql`select p.id, p.key, p.project_id, pr.key as project_key, p.review_scope, p.review_covered_by, p.review_rounds, p.review_synced_at
      from delivery.proposal p join delivery.project pr on pr.id = p.project_id where ${a.proposalId ? sql`p.id = ${a.proposalId}` : sql`p.key = ${a.key ?? ""}`}`);
    if (!p) return null;
    const findings = await toFindings(tx, await tx.execute(sql`${SELECT} where f.proposal_id = ${p.id} ${ORDER}`));
    const covered = (p.review_covered_by as string | null)?.match(/^\d+/)?.[0];
    return {
      proposalId: p.id as string, key: p.key as string, projectId: p.project_id as string, scope: (p.review_scope as string | null) ?? null, coveredBy: covered ? `${p.project_key as string}-${covered}` : null,
      rounds: int(p.review_rounds), syncedAt: iso(p.review_synced_at), open: findings.filter((f) => f.state === "open").length, findings,
    };
  });
}
