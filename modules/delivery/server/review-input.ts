import { z } from "zod";
import { COVERED_BY, LIMITS, SEVERITIES } from "../sync/review-limits";

const count = z.number().int().min(0).max(LIMITS.round);
const round = count.nullable();
const FindingInput = z.object({
  fp: z.string().min(1).max(LIMITS.fp), severity: z.enum(SEVERITIES), class: z.string().max(LIMITS.class).nullable(), text: z.string().min(1).max(LIMITS.text),
  file: z.string().max(LIMITS.file).nullable(), firstRound: round, lastRound: round, state: z.enum(["open", "resolved"]), resolvedRound: round,
});

export const ReviewInput = z.object({
  scope: z.enum(["change", "module-end", "covered-by"]),
  coveredBy: z.string().regex(new RegExp(`^${COVERED_BY}$`)).nullable(),
  rounds: count.optional(),
  findings: z.array(FindingInput).max(LIMITS.findings).optional(),
});
export type ReviewInput = z.infer<typeof ReviewInput>;
