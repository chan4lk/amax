import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { appendAudit, type ServiceContext } from "@amax/core/server";
import { planFindings, type FindingWrite } from "./findings-plan";
import { refOf } from "./findings";
import type { ReviewInput } from "./review-input";

type Row = Record<string, unknown>;
export type ReviewChange = "findings" | "scope" | null;
type Plan = { proposal: Row; writes: FindingWrite[]; next: number; change: ReviewChange };

const newer = (mark: unknown, than: string) => Boolean(mark) && new Date(mark as string) > new Date(than);

async function planReview(tx: Tx, key: string, review: ReviewInput | undefined, committedAt: string): Promise<Plan | null> {
  if (!review) return null;
  const [p] = await tx.execute(sql`select id, review_scope, review_covered_by, review_rounds, review_synced_at, review_commit_at, synced_commit_at
    from delivery.proposal where key = ${key} and source = 'specclaw' for update`);
  if (!p || newer(p.synced_commit_at, committedAt) || newer(p.review_commit_at, committedAt)) return null;
  if (review.findings && (review.rounds ?? 0) < Number(p.review_rounds ?? 0)) return null;
  const stored = review.findings ? await tx.execute(sql`select * from delivery.finding where proposal_id = ${p.id}`) : [];
  const writes = review.findings ? planFindings(stored, review.findings) : [];
  return { proposal: p, writes, next: Math.max(0, ...stored.map((s) => Number(s.number))) + 1, change: changeOf(p, review, writes.length) };
}

// 212 AC-2: what a review moves on a stored proposal, or on one not stored yet (all null), by one rule for every path.
function changeOf(p: Row, review: ReviewInput, writes: number): ReviewChange {
  const first = Boolean(review.findings) && !p.review_synced_at;
  const rescoped = (p.review_scope ?? "change") !== review.scope || (p.review_covered_by ?? null) !== review.coveredBy;
  const recount = Boolean(review.findings) && Number(p.review_rounds ?? 0) !== (review.rounds ?? 0);
  return first || recount || writes > 0 ? "findings" : rescoped ? "scope" : null;
}

export const newReviewChange = (review: ReviewInput | undefined): ReviewChange => (review ? changeOf({}, review, review.findings?.length ?? 0) : null);

export const reviewChange = async (tx: Tx, key: string, review: ReviewInput | undefined, committedAt: string): Promise<ReviewChange> =>
  (await planReview(tx, key, review, committedAt))?.change ?? null;

async function write(tx: Tx, ctx: ServiceContext, proposalId: unknown, writes: FindingWrite[], first: number, sha: string | null) {
  if (!writes.length) return;
  const added = writes.filter((w) => !w.id).map((w) => w.fingerprint);
  const rows = JSON.stringify(writes.map((w) => ({ ...w, number: w.id ? 0 : first + added.indexOf(w.fingerprint) })));
  const r = sql`jsonb_to_recordset(${rows}::jsonb) as r(id uuid, number int, fingerprint text, severity text, class text, body text, file text, first_round int, last_round int, state text, resolved_round int)`;
  await tx.execute(sql`update delivery.finding f set severity = r.severity, class = r.class, body = r.body, file = r.file, first_round = r.first_round, last_round = r.last_round,
    state = r.state, resolved_round = r.resolved_round, synced_sha = ${sha}, updated_at = now() from ${r} where f.id = r.id`);
  await tx.execute(sql`insert into delivery.finding (tenant_id, proposal_id, number, fingerprint, severity, class, body, file, first_round, last_round, state, resolved_round, synced_sha)
    select ${ctx.tenantId}, ${proposalId}, r.number, r.fingerprint, r.severity, r.class, r.body, r.file, r.first_round, r.last_round, r.state, r.resolved_round, ${sha} from ${r} where r.id is null`);
}

const statesOf = async (tx: Tx, key: string, proposalId: unknown) =>
  Object.fromEntries((await tx.execute(sql`select number, state from delivery.finding where proposal_id = ${proposalId} order by number`)).map((f) => [refOf(key, f.number), f.state as string]));

export async function storeReview(tx: Tx, ctx: ServiceContext, key: string, review: ReviewInput | undefined, at: { sha: string | null; committedAt: string }): Promise<ReviewChange> {
  const plan = await planReview(tx, key, review, at.committedAt);
  if (!plan || !review) return null;
  const { proposal: p, writes, change } = plan;
  const before = change ? await statesOf(tx, key, p.id) : {};
  await write(tx, ctx, p.id, writes, plan.next, at.sha);
  await tx.execute(sql`update delivery.proposal set review_scope = ${review.scope}, review_covered_by = ${review.coveredBy}, review_commit_at = ${at.committedAt}::timestamptz
    ${review.findings ? sql`, review_rounds = ${review.rounds ?? 0}, review_synced_at = now()` : sql``} where id = ${p.id}`);
  if (!change) return null;
  const after = await statesOf(tx, key, p.id);
  const moved = Object.fromEntries(Object.entries(after).filter(([ref, state]) => before[ref] !== state));
  await appendAudit(tx, ctx, { action: "delivery.finding.sync", resource: "delivery.proposal", resourceId: p.id as string,
    before: { scope: p.review_scope ?? null, findings: Object.fromEntries(Object.keys(moved).map((ref) => [ref, before[ref] ?? null])) },
    after: { scope: review.scope, coveredBy: review.coveredBy, sha: at.sha, rounds: review.rounds ?? null, written: writes.length, findings: moved } });
  return change;
}
