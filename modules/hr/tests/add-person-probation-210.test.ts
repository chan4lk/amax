import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { END_BEFORE_START } from "../server/probation-on-add";
import { addPerson } from "../server/services";
import { hrDatabase } from "./setup";

describe.skipIf(!hasDb)("210 review: a probation end date alone means on probation (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let entity: string;
  beforeAll(async () => {
    db = await hrDatabase();
    entity = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());
  const add = async (input: Record<string, unknown>) => addPerson(ctxFor(await db.as("sahan"), "mcp"),
    { title: "QA engineer", department: "Engineering", entity, joinedOn: "2026-10-01", ...input } as never);
  const saved = async (id: string) => {
    const [p] = await db.tx((tx) => tx.execute(sql`select to_char(ends_on, 'YYYY-MM-DD') as ends from hr.probation where person_id = ${id}`));
    const [a] = await db.tx((tx) => tx.execute(sql`select after from core.audit_event where action = 'hr.person.add' and resource_id = ${id}`));
    return { ends: p?.ends ?? null, audit: (a.after as Record<string, unknown>).probationEndsOn ?? null };
  };

  it.each([
    ["an end date with no contract type", { name: "Asha Fernando", probationEndsOn: "2027-04-01" }, { ends: "2027-04-01", audit: "2027-04-01" }],
    ["Probation with its end date", { name: "Ravi Gunawardena", onProbation: "yes", probationEndsOn: "2027-05-01" }, { ends: "2027-05-01", audit: "2027-05-01" }],
    ["Permanent with a stray end date", { name: "Dilani Jayasuriya", onProbation: "no", probationEndsOn: "2027-04-01" }, { ends: null, audit: null }],
  ])("%s", async (_name, input, want) => {
    expect(await saved((await add(input)).id)).toEqual(want);
  });

  it("an end date alone before the start is refused, not dropped", async () => {
    await expect(add({ name: "Chamari Wickramasinghe", probationEndsOn: "2026-09-01" })).rejects.toThrow(END_BEFORE_START);
  });
});
