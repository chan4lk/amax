import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { isDate } from "@amax/core/form-dates";

type ProbationInput = { onProbation?: "yes" | "no"; probationEndsOn?: string; joinedOn?: string };

export const NO_END = "Pick when their probation ends";
export const END_BEFORE_START = "Pick a probation end date after the start date";

export const onProbationOf = (a: ProbationInput): "yes" | "no" => a.onProbation ?? (a.probationEndsOn ? "yes" : "no");

export function probationProblem(a: ProbationInput, draft = false): { field: string; message: string } | undefined {
  if (onProbationOf(a) !== "yes") return undefined;
  if (!a.probationEndsOn) return draft ? undefined : { field: "probationEndsOn", message: NO_END };
  if (!isDate(a.probationEndsOn)) return { field: "probationEndsOn", message: "Enter a real date, like 2027-01-05" };
  if (a.joinedOn && a.probationEndsOn <= a.joinedOn) return { field: "probationEndsOn", message: END_BEFORE_START };
  return undefined;
}

export async function isNewDepartment(tx: Tx, department: string) {
  const [d] = await tx.execute(sql`select 1 from hr.employment where lower(department) = lower(${department}) limit 1`);
  return !d;
}

export async function openProbation(tx: Tx, tenantId: string, personId: string, endsOn: string) {
  await tx.execute(sql`insert into hr.probation (tenant_id, person_id, ends_on, status) values (${tenantId}, ${personId}, ${endsOn}, 'open')`);
}
