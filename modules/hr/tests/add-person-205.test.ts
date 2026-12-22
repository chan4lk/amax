import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ToolError } from "@amax/mcp";
import { hasDb } from "@amax/db/testdb";
import { AddPersonInput, refuseAdd } from "../server/add-person-card";
import { ctxFor } from "../server/context";
import { END_BEFORE_START, NO_END } from "../server/probation-on-add";
import { addPerson } from "../server/services";
import { hrDatabase } from "./setup";

describe.skipIf(!hasDb)("205 probation saved with the person (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let entity: string;
  beforeAll(async () => {
    db = await hrDatabase();
    entity = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());
  const add = async (input: Record<string, unknown>) => addPerson(ctxFor(await db.as("sahan"), "mcp"),
    { title: "QA engineer", department: "Engineering", entity, joinedOn: "2026-10-01", ...input } as never);
  const probation = (id: string) => db.tx((tx) => tx.execute(sql`select to_char(ends_on, 'YYYY-MM-DD') as ends, status from hr.probation where person_id = ${id}`));

  it("AC7 a sentence's probation and its end date survive into the card's draft", () => {
    const draft = AddPersonInput.partial().parse({ name: "Nimal Perera", onProbation: "yes", probationEndsOn: "2027-07-05", managerEmployeeNo: "LL-0101" });
    expect(draft).toMatchObject({ onProbation: "yes", probationEndsOn: "2027-07-05", managerEmployeeNo: "LL-0101" });
  });

  it("AC8 Confirm writes an open probation with the card's end date, none for Permanent, and refuses a missing or early end", async () => {
    const onProbation = await add({ name: "Nimal Perera", onProbation: "yes", probationEndsOn: "2027-04-01" });
    expect(await probation(onProbation.id)).toEqual([{ ends: "2027-04-01", status: "open" }]);
    const permanent = await add({ name: "Ruwani Silva", onProbation: "no", probationEndsOn: "2027-04-01", department: "Design" });
    expect(await probation(permanent.id)).toEqual([]);
    const [audit] = await db.tx((tx) => tx.execute(sql`select actor, after from core.audit_event where action = 'hr.person.add' and resource_id = ${permanent.id}`));
    expect(audit.after).toMatchObject({ name: "Ruwani Silva", department: "Design", newDepartment: true, onProbation: "no" });
    expect((audit.after as Record<string, unknown>).probationEndsOn).toBeUndefined();
    await expect(add({ name: "Kavindu Perera", onProbation: "yes" })).rejects.toThrow(NO_END);
    await expect(add({ name: "Kavindu Perera", onProbation: "yes", probationEndsOn: "2026-10-01" })).rejects.toThrow(END_BEFORE_START);
    await expect(refuseAdd(db.maya, { onProbation: "yes", joinedOn: "2026-10-01", probationEndsOn: "2026-09-01" })).rejects.toMatchObject({ field: "probationEndsOn", message: END_BEFORE_START });
    await expect(refuseAdd(db.maya, { onProbation: "yes" }, { draft: true })).resolves.toBeUndefined();
    await expect(refuseAdd(db.maya, { onProbation: "yes" })).rejects.toBeInstanceOf(ToolError);
  });
});
