import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Health } from "../server/health-types";
import { sharedDb, T } from "./db";

const ORDER = { bad: 0, warn: 1, ok: 2 };

describe.skipIf(!hasDb)("health board (Postgres)", () => {
  const use = sharedDb();

  it("AC1 AC4 AC6 an Admin gets four figures and a ranked attention list with problems first", async () => {
    const h = await use().call<Health & { show: string }>("maya", "get_health", {});
    expect(h.scope).toBe("all");
    expect(h.stats.map((s) => s.key)).toEqual(["utilisation", "over", "timesheets", "certifications"]);
    const levels = h.attention.map((r) => ORDER[r.level]);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(h.show).toBe("/insights");
  });

  it("AC2 delivery health counts projects on track, tight and behind for their go-live date, from the risk scan's rows", async () => {
    const { delivery } = await use().call<Health>("maya", "get_health", {});
    expect(delivery.state).toBe("ok");
    expect(delivery.onTrack + delivery.tight + delivery.behind).toBe(delivery.rows.length);
    expect(delivery.rows.every((r) => r.goLive && (r.late ?? 0) >= 0)).toBe(true);
  });

  it("AC3 AC10 a PM who may not read finance sees only their projects and no money", async () => {
    const db = use();
    const [u] = await db.q(sql`insert into auth.user (tenant_id, email, name, status) values (${T}, 'pmonly@lumenlabs.test', 'Only PM', 'active') returning id`);
    await db.q(sql`insert into auth.role_assignment (tenant_id, user_id, role, source) values (${T}, ${u.id}, 'PM', 'manual')`);
    await db.q(sql`update delivery.project set manager_user_id = ${u.id} where key = 'FLT'`);
    const h = await db.call<Health>("pmonly", "get_health", {});
    expect(h.scope).toBe("mine");
    expect(h.projects).toBe(1);
    expect(h.money).toEqual({ state: "hidden", ready: [], books: [] });
    expect(h.delivery.rows.length).toBeLessThanOrEqual(1);
  });

  it("AC3 an Admin sees money by currency, ready to invoice and invoiced against contract value", async () => {
    const { money } = await use().call<Health>("maya", "get_health", {});
    expect(money.state).toBe("ok");
    expect(money.books.every((b) => b.invoiced <= b.value)).toBe(true);
  });

  it("AC5 spare capacity is given for each month of the horizon", async () => {
    const db = use();
    expect((await db.call<Health>("maya", "get_health", {})).spare.months).toHaveLength(3);
    expect((await db.call<Health>("maya", "get_health", { horizon: "12m" })).spare.months).toHaveLength(12);
  });

  it("AC7 coming up is in date order, one line per event", async () => {
    const { coming } = await use().call<Health>("maya", "get_health", {});
    const dates = coming.map((c) => c.on);
    expect(dates).toEqual([...dates].sort());
    expect(new Set(coming.map((c) => c.id)).size).toBe(coming.length);
  });

  it("AC8 AC9 a pin names one part, and show_insights returns the page path for the chosen horizon", async () => {
    const db = use();
    const part = await db.call<Record<string, unknown>>("maya", "get_health", { part: "money" });
    expect(Object.keys(part).sort()).toEqual(["money", "scope", "show", "today"]);
    const shown = await db.call<{ show: string }>("maya", "show_insights", { horizon: "12m" });
    expect(shown.show).toBe("/insights?horizon=12m");
  });
  it("AC7 each Coming up row's pin opens that row's own certification or person", async () => {
    const db = use();
    const { coming } = await db.call<Health>("maya", "get_health", {});
    const kinds = new Set(coming.map((c) => c.id.split("-")[0]));
    expect(kinds.has("cert")).toBe(true);
    expect(kinds.has("join") || kinds.has("leave")).toBe(true);
    for (const c of coming) {
      const wanted = Object.values(c.pin.args)[0];
      expect(c.pin.tool).toBe(c.id.startsWith("cert-") ? "get_certification" : "get_person");
      expect(c.id.endsWith(wanted)).toBe(true);
      expect(JSON.stringify(await db.call("maya", c.pin.tool, c.pin.args))).toContain(wanted);
    }
  });
});
