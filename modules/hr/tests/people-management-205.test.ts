import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { listDirectory } from "../server/queries";
import { addPerson } from "../server/services";
import { PeoplePage } from "../ui/PeoplePage";
import { hrDatabase } from "./setup";

const html = async (node: unknown) => (await import("react-dom/server")).renderToStaticMarkup((await node) as never);
const rowsIn = (page: string) => (page.match(/<tr class="pinnable[^"]*">/g) ?? []).length;

describe.skipIf(!hasDb)("205 People management (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let v: Viewer;
  beforeAll(async () => { db = await hrDatabase(); v = await db.as("sahan"); }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC10 the card lists the ten latest start dates, newest first, a new person at their place; See more opens the full list in the same order, with Show latest 10 back", async () => {
    const { rows, total } = await listDirectory(v, { limit: 10, latest: true });
    expect(rows).toHaveLength(10);
    expect(total).toBeGreaterThan(10);
    expect(rows.map((r) => r.joinedOn)).toEqual([...rows.map((r) => r.joinedOn)].sort().reverse());
    const at = rows[4].joinedOn!;
    const { employeeNo } = await addPerson(ctxFor(v, "mcp"), { name: "Suwimali Wickrama", title: "QA engineer", department: "Engineering", entity: "Sri Lanka", joinedOn: at });
    const after = (await listDirectory(v, { limit: 10, latest: true })).rows;
    const place = after.filter((r) => r.joinedOn! > at || (r.joinedOn === at && r.name < "Suwimali Wickrama")).length;
    expect(after[place].employeeNo).toBe(employeeNo);
    const page = await html(PeoplePage({ params: {}, viewer: v } as never));
    expect(page).toContain("<h2>People management</h2>");
    expect(rowsIn(page)).toBe(10);
    expect(page).toContain(`href="/hr/p/${employeeNo}"`);
    expect(page).toMatch(/<a class="btn" href="\/hr\/all">See more<\/a>/);
    expect(await html(PeoplePage({ params: { entity: "lk" }, viewer: v } as never))).toContain(`href="/hr/e/lk/all">See more</a>`);
    const full = await html(PeoplePage({ params: { all: "all" }, viewer: v } as never));
    expect(rowsIn(full)).toBe(total + 1);
    expect(full).toContain(`All ${total + 1} people · newest first`);
    expect(full).toMatch(/<a class="btn" href="\/hr">Show latest 10<\/a>/);
    const names = [...full.matchAll(/href="\/hr\/p\/([^"]+)"/g)].map((m) => m[1]).slice(0, 10);
    expect(names).toEqual(after.map((r) => r.employeeNo));
    expect(await html(PeoplePage({ params: { entity: "lk", all: "all" }, viewer: v } as never))).toContain(`href="/hr/e/lk">Show latest 10</a>`);
  });
});
