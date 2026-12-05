import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { createRegistry } from "@amax/mcp";
import manifest from "../module";
import { timeOverview } from "../server/overview";
import { sql } from "drizzle-orm";
import { pinSuggestions } from "../pin-suggestions";
import { timeDb } from "./db";

// 164: the Overview's timesheet approvals, one row per person and week, each pinned to that person-week.
describe.skipIf(!hasDb)("164 timesheet approvals per person (Postgres)", () => {
  let db: Awaited<ReturnType<typeof timeDb>>;
  beforeAll(async () => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-16T08:00:00Z") }); db = await timeDb(); }, 60_000);
  afterAll(() => { vi.useRealTimers(); return db?.t.drop(); });

  it.each([
    ["maya", ["Nimal Silva", "Kasun Dias", "Ayesha Rahman"]],
    ["nimal", ["Kasun Dias"]],
  ])("AC1 %s sees one row for each W42 timesheet they may approve, with its period, hours and status", async (who, people) => {
    const rows = (await timeOverview(await db.as(who as never), {})).waiting!;
    expect(rows.map((r) => r.title)).toEqual(people.map((p) => `${p}, W42 timesheet`));
    expect(rows.map((r) => [r.group, r.context, r.since])).toEqual(people.map(() => ["approval", "Oct 12 – Oct 18", "2026-10-15T17:30:00.000Z"]));
    expect(rows.every((r) => /^\d+(\.\d)? h, \d+% from agents · Submitted$/.test(r.detail!))).toBe(true);
  });

  it("AC2 each row's pin opens that person's week as a record, labelled from it, and Review names the person", async () => {
    const maya = await db.as("maya");
    const registry = createRegistry([manifest]);
    const tool = registry.all.find((t) => t.name === "get_person_week")!;
    const of = (tool.pin as unknown as { of: (r: unknown) => { id: string; label: string } | null }).of;
    for (const row of (await timeOverview(maya, {})).waiting!) {
      const person = row.title.split(",")[0];
      expect([row.pin.tool, row.prompt]).toEqual(["get_person_week", `Review ${person}'s W42 timesheet`]);
      const week = (await registry.call(maya, row.pin.tool, row.pin.args, { source: "chat" })) as { personName: string; week: string };
      expect([week.personName, week.week]).toEqual([person, "2026-W42"]);
      // Review round 2 (R3, 059): the pin names the week by its id, and its label is read from the record.
      expect(of(week)).toEqual({ id: row.pin.args.weekId, label: row.title });
    }
  });

  it.each([
    ["kasun", "an Engineer who may not see others' weeks"],
    ["ayesha", "someone who isn't Nimal's approver"],
  ])("AC2 %s, %s, gets no record from an approval row's pin", async (who) => {
    const row = (await timeOverview(await db.as("maya"), {})).waiting!.find((r) => r.title.startsWith("Nimal Silva"))!;
    expect(await createRegistry([manifest]).call(await db.as(who as never), "get_person_week", row.pin.args, { source: "chat" })).toBeNull();
  });

  // Review round 3: the row's pin offers what Team time's pin of the same week offers, through either tool.
  it.each(["get_person_week", "get_timesheet"])("AC2 pinning a row through %s offers to approve that person's timesheet", async (tool) => {
    const maya = await db.as("maya");
    const row = (await timeOverview(maya, {})).waiting!.find((r) => r.title.startsWith("Kasun Dias"))!;
    const offer = pinSuggestions.find((p) => p.tool === tool)!;
    expect((await offer.suggest(maya as never, row.pin.args)).map((o) => [o.label, o.tool])).toEqual([["Approve Kasun's timesheet", "approve_week"]]);
  });

  it("AC2 a person's own week, pinned by id, is labelled with their name, not 'you'", async () => {
    const kasun = await db.as("kasun");
    const [w] = await db.q(sql`select w.id from time.week w join auth.user u on u.id = w.user_id where u.email = 'kasun@lumenlabs.test' limit 1`);
    const registry = createRegistry([manifest]);
    const of = (registry.all.find((t) => t.name === "get_person_week")!.pin as unknown as { of: (r: unknown) => { label: string } | null }).of;
    const week = (await registry.call(kasun, "get_person_week", { weekId: w.id }, { source: "chat" })) as { week: string };
    expect(of(week)?.label).toBe(`Kasun Dias, ${week.week.slice(5)} timesheet`);
  });
});
