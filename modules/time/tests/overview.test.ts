import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { getProjectRef } from "@amax/delivery/contracts";
import { withTenant } from "@amax/db";
import { weeklyHours } from "../contracts";
import { hoursTrend, timeOverview } from "../server/overview";
import { T, timeDb } from "./db";

describe.skipIf(!hasDb)("Overview parts (Postgres)", () => {
  let db: Awaited<ReturnType<typeof timeDb>>;
  // 104 AC-15: "this week" is the viewer's current week, so the clock is pinned to the fixtures' day (2026-10-16, W42).
  beforeAll(async () => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-16T08:00:00Z") }); db = await timeDb(); }, 60_000);
  afterAll(() => { vi.useRealTimers(); return db?.t.drop(); });

  it("068 AC-2 hours per week split agents and people, filtered by project, with the ticket, by-project share and timesheets to approve", async () => {
    const maya = await db.as("maya");
    const all = await timeOverview(maya, {});
    expect(all.tickets).toEqual([expect.objectContaining({ label: "Hours this week", value: "141.5", percent: 64 })]);
    const trend = all.panels!.find((p) => p.kind === "series");
    expect(trend).toMatchObject({ labels: expect.arrayContaining(["W42"]), pin: { tool: "get_hours_trend", args: { weeks: 12 } } });
    if (trend?.kind !== "series") throw new Error("no trend");
    expect(trend.labels).toHaveLength(12);
    // 157 AC-5: only submitted and approved weeks count, so W42 is the 87.5 h submitted, not the 141.5 h logged.
    expect([trend.series[0].data.at(-1), trend.series[1].data.at(-1)]).toEqual([58.1, 29.4]);
    const share = all.panels!.find((p) => p.kind === "share");
    if (share?.kind !== "share") throw new Error("no share");
    expect(share.parts.reduce((t, p) => t + p.value, 0)).toBeCloseTo(141.5, 1);
    // 164 AC-1: one approval row per person; together they are the 87.5 h submitted.
    expect(all.waiting!.map((w) => [w.group, w.action])).toEqual([["approval", "Review"], ["approval", "Review"], ["approval", "Review"]]);
    expect(all.waiting!.reduce((t, w) => t + Number(w.detail!.split(" h")[0]), 0)).toBeCloseTo(87.5, 1);

    const con = (await withTenant(db.app, T, (tx) => getProjectRef(tx, "CON")))!;
    const only = await timeOverview(maya, { hp: con.id, hw: "26" });
    const conTrend = only.panels!.find((p) => p.kind === "series");
    if (conTrend?.kind !== "series") throw new Error("no trend");
    expect(conTrend.labels).toHaveLength(26);
    expect(conTrend.series[0].data.at(-1)! + conTrend.series[1].data.at(-1)!).toBeCloseTo(47.5, 1);
    const ignored = await timeOverview(maya, { hp: "javascript:alert(1)", hw: "9999" });
    expect(ignored.panels!.find((p) => p.kind === "series")).toMatchObject({ pin: { args: { weeks: 12 } } });

    const nimal = await timeOverview(await db.as("nimal"), {});
    expect(Number(nimal.tickets![0].value)).toBeLessThan(141.5);
  });

  it.each([
    ["the contract called with no options", async (v: never) => (await withTenant(db.app, T, (tx) => weeklyHours(tx, v, { last: { year: 2026, week: 42 }, weeks: 4 }))).at(-1)!],
    ["the get_hours_trend read behind the chart's pin", async (v: never) => (await hoursTrend(v, { weeks: 4 })).at(-1)!],
    ["the contract filtered to one project", async (v: never) => {
      const con = (await withTenant(db.app, T, (tx) => getProjectRef(tx, "CON")))!;
      return (await withTenant(db.app, T, (tx) => weeklyHours(tx, v, { last: { year: 2026, week: 42 }, weeks: 4, projectId: con.id }))).at(-1)!;
    }],
  ])("157 AC-5 drafts never count, whoever reads the trend: %s", async (name, read) => {
    const w42 = await read((await db.as("maya")) as never);
    expect(w42.agentHours + w42.personHours).toBeCloseTo(name.includes("one project") ? 47.5 : 87.5, 1);
  });
});
