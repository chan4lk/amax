import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { createRegistry } from "@amax/mcp";
import { listProjectSchedules } from "../contracts";
import delivery from "../module";
import { proposalDb, T } from "./proposal-db";

describe.skipIf(!hasDb)("140 the go-live date (Postgres)", () => {
  let db: Awaited<ReturnType<typeof proposalDb>>;
  let maya: Viewer, kasun: Viewer;
  const registry = createRegistry([delivery]);
  const set = (v: Viewer, projectKey: string, goLiveDate: string | null) => registry.call(v, "set_go_live_date", { projectKey, goLiveDate }, { source: "mcp" });
  beforeAll(async () => { db = await proposalDb(); maya = await db.as("maya"); kasun = await db.as("kasun"); }, 120_000);
  afterAll(() => db?.t.drop());

  it("AC2 the project's PM sets, changes and clears the go-live date, audited; someone else is refused; the schedule read returns only the projects asked for", async () => {
    const [con, flt] = await db.q(sql`select id, key from delivery.project where key in ('CON', 'FLT') order by key`);
    await expect(set(maya, "CON", "2026-12-15")).resolves.toMatchObject({ projectKey: "CON", goLiveDate: "2026-12-15" });
    const [audit] = await db.q(sql`select before, after from core.audit_event where action = 'delivery.project.go_live' order by seq desc limit 1`);
    expect(audit).toMatchObject({ after: { goLiveDate: "2026-12-15" } });
    await expect(set(kasun, "CON", "2026-12-20")).rejects.toThrow();
    await expect(set(maya, "CON", "2026-12-15")).rejects.toThrow(/already has that go-live date/);
    const rows = await withTenant(db.app, T, (tx) => listProjectSchedules(tx, maya, [con.id as string]));
    expect(rows.map((r) => [r.key, r.goLiveDate])).toEqual([["CON", "2026-12-15"]]);
    expect(rows.some((r) => r.id === flt.id)).toBe(false);
    await expect(set(maya, "CON", null)).resolves.toMatchObject({ goLiveDate: null });
    expect((await withTenant(db.app, T, (tx) => listProjectSchedules(tx, maya, [con.id as string])))[0].goLiveDate).toBeNull();
  });
});
