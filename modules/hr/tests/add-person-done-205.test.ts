import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { ctxFor } from "../server/context";
import { addPerson } from "../server/services";
import { peopleStats } from "../server/stats";
import { hrDatabase } from "./setup";

describe.skipIf(!hasDb)("205 amax's message after Confirm (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let entity: string;
  beforeAll(async () => {
    db = await hrDatabase();
    entity = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC8 a start today lists every figure that changed; a future start says when they'll be counted", async () => {
    const v = await db.as("sahan");
    const doneLine = mcpTools.find((t) => t.name === "add_person")!.doneLine!;
    const before = await peopleStats(v);
    const input = { name: "Nimal Perera", title: "QA engineer", department: "Engineering", entity, onProbation: "yes" as const, probationEndsOn: "2099-01-01" };
    const result = await addPerson(ctxFor(v, "mcp"), input);
    const s = await peopleStats(v);
    expect(s.headcount).toBe(before.headcount + 1);
    const month = new Date(`${s.day}T00:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
    const regions = s.byEntity.map((e) => `${e.n} ${e.country === "LK" ? "Sri Lanka" : "Australia"}`).join(", ");
    const eng = s.departments.find((d) => d.name === "Engineering")!.n;
    expect(await doneLine(v as never, input as never, result)).toBe(`Nimal Perera added. Headcount is now ${s.headcount} (${regions}). Joiners this quarter: ${s.quarter.joined}. ` +
      `On probation: ${s.probation.open}. Engineering: ${eng}. Joiners in ${month}: ${s.joiners[s.months.length - 1]}.`);
    const later = { ...input, name: "Ruwani Silva", onProbation: "no" as const, joinedOn: "2099-01-05" };
    expect(await doneLine(v as never, later as never, await addPerson(ctxFor(v, "mcp"), later)))
      .toBe("Ruwani Silva joins on Jan 5. They're shown as joining soon and will be counted in Headcount from that date.");
  });
});
