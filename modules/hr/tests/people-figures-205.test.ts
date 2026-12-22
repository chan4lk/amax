import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import { addMonths } from "@amax/core/form-dates";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { addPerson } from "../server/services";
import { peopleStats, type PeopleStats } from "../server/stats";
import { hrDatabase } from "./setup";

const lanka = (s: PeopleStats) => s.byEntity.find((e) => e.country === "LK")!.n;
const dept = (s: PeopleStats, name: string) => s.departments.find((d) => d.name === name)?.n ?? 0;
const month = (s: PeopleStats) => s.joiners[s.months.length - 1];

describe.skipIf(!hasDb)("205 the People figures follow the new person (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let v: Viewer;
  let entity: string;
  beforeAll(async () => {
    db = await hrDatabase();
    v = await db.as("sahan");
    entity = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());
  const add = async (more: Record<string, unknown>) => {
    const before = await peopleStats(v);
    await addPerson(ctxFor(v, "mcp"), { title: "QA engineer", department: "Engineering", entity, ...more } as never);
    return { before, after: await peopleStats(v) };
  };

  it("AC9 Headcount, region, department, joiners, probation and upcoming follow each add; leavers never move", async () => {
    const start = await peopleStats(v);
    const permanent = await add({ name: "Nimal Perera", onProbation: "no" });
    expect([permanent.after.headcount, lanka(permanent.after), dept(permanent.after, "Engineering"), month(permanent.after), permanent.after.quarter.joined])
      .toEqual([permanent.before.headcount + 1, lanka(permanent.before) + 1, dept(permanent.before, "Engineering") + 1, month(permanent.before) + 1, permanent.before.quarter.joined + 1]);
    expect(permanent.after.probation).toEqual(permanent.before.probation);

    const thisMonth = start.day.slice(0, 7);
    const probation = await add({ name: "Ruwani Silva", joinedOn: addMonths(`${thisMonth}-01`, -3), onProbation: "yes", probationEndsOn: `${thisMonth}-28` });
    expect(probation.after.probation).toEqual({ open: probation.before.probation.open + 1, dueThisMonth: probation.before.probation.dueThisMonth + 1 });

    const future = await add({ name: "Kavindu Dias", joinedOn: "2099-01-05", onProbation: "no" });
    expect(future.after.headcount).toBe(future.before.headcount);
    expect(future.after.upcoming.n).toBe(future.before.upcoming.n + 1);

    const fresh = await add({ name: "Tharindu Jay", department: "Data Office", onProbation: "no" });
    expect(dept(fresh.before, "Data Office")).toBe(0);
    expect(dept(fresh.after, "Data Office")).toBe(1);

    const end = await peopleStats(v);
    expect([end.leavers, end.quarter.left]).toEqual([start.leavers, start.quarter.left]);
  });
});
