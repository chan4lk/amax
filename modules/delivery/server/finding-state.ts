import { sql } from "drizzle-orm";
import { z } from "zod";
import { can, viewerOf, type Viewer } from "@amax/auth";
import type { ToolCard } from "@amax/core";
import { defineService, getRuntime, type ServiceContext } from "@amax/core/server";
import { withTenant, type Tx } from "@amax/db";
import { ToolError } from "@amax/mcp";
import { findingWhere, type Finding } from "./findings";
import { invalid, notFound } from "./refusal";

export const CLOSE = "delivery:release:create";
export const ref = z.string().regex(/^[A-Z][A-Z0-9]{1,9}-\d{3,6}-F\d+$/, "a finding's reference such as CON-012-F2");
export const CloseInput = z.object({ finding: ref, reason: z.string().trim().min(3).max(500) });
export const ReopenInput = z.object({ finding: ref });

type Move = "close" | "reopen";
const byOf = (ctx: ServiceContext) => (ctx.onBehalfOf ? `${ctx.actor.id} for ${ctx.onBehalfOf}` : ctx.actor.id);

function stateRefusal(f: Finding, move: Move) {
  if (f.withdrawn) return `${f.proposalKey} was withdrawn`;
  if (move === "reopen") return f.state === "closed" ? null : `${f.ref} isn't closed, so there's nothing to reopen`;
  return f.state === "open" ? null : `${f.ref} is already ${f.state}, so there's nothing to close`;
}

const unknown = (name: string, what = "close or reopen") => `no finding ${name} you can ${what}`;

export async function lockedFor(tx: Tx, ctx: ServiceContext, name: string, what?: string) {
  const f = await findingWhere(tx, { ref: name }, true);
  const v = viewerOf(ctx);
  if (!f || (v && !can(v, CLOSE, { projectId: f.projectId }))) throw notFound(unknown(name, what));
  return f;
}

async function lockedFinding(tx: Tx, ctx: ServiceContext, name: string, move: Move) {
  const f = await lockedFor(tx, ctx, name);
  const why = stateRefusal(f, move);
  if (why) throw invalid(why);
  return f;
}

const audited = (f: Finding, state: string, reason: string | null) => ({ ref: f.ref, proposalId: f.proposalId, state, reason });

export const closeFinding = defineService({
  scoped: true, name: "delivery.finding.close", action: CLOSE, resource: "delivery.finding", input: CloseInput,
  async run(tx, input, ctx) {
    const f = await lockedFinding(tx, ctx, input.finding, "close");
    await tx.execute(sql`update delivery.finding set state = 'closed', closed_by = ${byOf(ctx)}, closed_at = now(), close_reason = ${input.reason}, updated_at = now() where id = ${f.id}`);
    return { result: { finding: f.ref, state: "closed" }, resourceId: f.id, before: audited(f, f.state, null), after: audited(f, "closed", input.reason) };
  },
});

export const reopenFinding = defineService({
  scoped: true, name: "delivery.finding.reopen", action: CLOSE, resource: "delivery.finding", input: ReopenInput,
  async run(tx, input, ctx) {
    const f = await lockedFinding(tx, ctx, input.finding, "reopen");
    await tx.execute(sql`update delivery.finding set state = 'open', resolved_round = null, closed_by = null, closed_at = null, close_reason = null, updated_at = now() where id = ${f.id}`);
    return { result: { finding: f.ref, state: "open" }, resourceId: f.id, before: { ...audited(f, "closed", f.closeReason), closedBy: f.closedBy }, after: audited(f, "open", null) };
  },
});

const read = (v: Viewer, name: string) => withTenant(getRuntime().db, v.tenantId, (tx) => findingWhere(tx, { ref: name }));
export async function visibleFinding(v: Viewer, name: string, what?: string) {
  const f = await read(v, name);
  if (!f || !can(v, CLOSE, { projectId: f.projectId })) throw new ToolError(unknown(name, what), "invalid_input", "finding");
  return f;
}

export const proposeMove = (move: Move) => async (v: Viewer, a: { finding: string }) => {
  const f = await visibleFinding(v, a.finding);
  const why = stateRefusal(f, move);
  if (why) throw new ToolError(why, "invalid_input", "finding");
};

export const moveCard = (move: Move) => async (v: Viewer, a: { finding: string; reason?: string }): Promise<ToolCard> => {
  const f = await read(v, a.finding);
  const title = `${move === "close" ? "Close" : "Reopen"} ${a.finding}`;
  const after = move === "close" ? "a later sync that still reports it leaves it closed" : "the next sync sets its state from the repo again";
  const lines = [["Finding", f?.text], ["Reason", a.reason], ["After", after]].flatMap(([label, value]) => (value ? [{ label: label!, value }] : []));
  return { title, lines, look: { kind: `${move === "close" ? "Close" : "Reopen"} a finding`, subject: title, confirm: `${move === "close" ? "Close" : "Reopen"} finding`, done: `Done: ${a.finding} is ${move === "close" ? "closed" : "open again"}` } };
};
