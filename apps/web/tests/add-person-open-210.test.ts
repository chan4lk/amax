import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "@amax/hr/mcp";
import { hrDatabase } from "@amax/hr/tests/setup";
import { doneOutcome } from "../lib/chat-outcome";

describe.skipIf(!hasDb)("210 add_person hands back the profile link (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let entity: string;
  beforeAll(async () => {
    db = await hrDatabase();
    entity = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC-8 one add, and its result opens /hr/p/<employee no> as View their profile", async () => {
    const v = await db.as("sahan");
    const count = async () => Number((await db.tx((tx) => tx.execute(sql`select count(*)::int as n from hr.person`)))[0].n);
    const before = await count();
    const tool = mcpTools.find((t) => t.name === "add_person")!;
    const result = await tool.run(v as never, { name: "Test Joiner", title: "QA engineer", department: "Engineering", entity, onProbation: "no" } as never, "chat") as { employeeNo: string; open: unknown };
    expect(await count()).toBe(before + 1);
    expect(result.open).toEqual({ label: "View their profile", url: `/hr/p/${result.employeeNo}` });
    expect(doneOutcome("Add Test Joiner", result, "Test Joiner added.").open).toEqual({ label: "View their profile", url: `/hr/p/${result.employeeNo}` });
  });
});
