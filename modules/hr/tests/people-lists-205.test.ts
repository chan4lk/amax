import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import { addMonths } from "@amax/core/form-dates";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { peopleList } from "../server/people-list-reply";
import { addPerson } from "../server/services";
import { peopleStats } from "../server/stats";
import { hrDatabase } from "./setup";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

describe.skipIf(!hasDb)("205 the People chips answer from the records (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let v: Viewer;
  let thisMonth: string;
  const add = async (more: Record<string, unknown>) => addPerson(ctxFor(v, "mcp"), { title: "QA engineer", department: "Engineering", entity: "Sri Lanka", ...more } as never);
  beforeAll(async () => {
    db = await hrDatabase();
    v = await db.as("maya");
    thisMonth = (await peopleStats(v)).day.slice(0, 7);
  }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC1 Whose probation ends this month? lists every open probation ending this month, as the On probation card counts them", async () => {
    const { employeeNo } = await add({ name: "Ruwani Silva", joinedOn: addMonths(`${thisMonth}-01`, -3), onProbation: "yes", probationEndsOn: `${thisMonth}-28` });
    const r = await peopleList(v, "probation_due");
    expect(r.people).toHaveLength((await peopleStats(v)).probation.dueThisMonth);
    expect(r.reply.split("\n")[0]).toBe(`**${r.people.length} probation review${r.people.length === 1 ? " is" : "s are"}** due this month:`);
    expect(r.reply).toContain(`- [Ruwani Silva](/hr/p/${employeeNo}) · QA engineer, Engineering · ends ${day(`${thisMonth}-28`)}`);
  });

  it("AC1 Show this quarter's joiners lists them newest first, as the Joiners card counts them, then who is joining soon", async () => {
    const today = await add({ name: "Suwimali Wickrama", onProbation: "no" });
    const soon = await add({ name: "Kavindu Dias", joinedOn: "2099-01-05", onProbation: "no" });
    const s = await peopleStats(v);
    const r = await peopleList(v, "quarter_joiners") as Awaited<ReturnType<typeof peopleList>> & { joiningSoon: { on: string | null }[] };
    expect([r.people.length, r.joiningSoon.length]).toEqual([s.quarter.joined, s.upcoming.n]);
    expect(r.people.map((p) => p.on)).toEqual([...r.people.map((p) => p.on)].sort().reverse());
    expect(r.reply).toContain(`- [Suwimali Wickrama](/hr/p/${today.employeeNo}) · QA engineer, Engineering · started `);
    expect(r.reply).toContain(`**Joining soon**\n`);
    expect(r.reply).toContain(`- [Kavindu Dias](/hr/p/${soon.employeeNo}) · QA engineer, Engineering · starts 5 Jan 2099`);
  });

  it("AC1 Who reports to me? lists the signed-in person's reports, and says so when there are none", async () => {
    const [nimal] = await db.tx((tx) => tx.execute(sql`select employee_no, title from hr.person where name = 'Nimal Silva'`));
    const r = await peopleList(v, "my_reports");
    expect(r.reply.split("\n")[0]).toMatch(/^\*\*\d+ (person reports|people report)\*\* to you:$/);
    expect(r.reply).toContain(`- [Nimal Silva](/hr/p/${String(nimal.employee_no)}) · ${String(nimal.title)}`);
    expect((await peopleList({ ...v, userId: randomUUID() }, "my_reports")).reply).toBe("Nobody reports to you yet.");
  });
});
