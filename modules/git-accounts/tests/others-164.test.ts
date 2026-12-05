import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { setInstalledModules } from "@amax/core/server";
import { discoverModules } from "@amax/core/registry";
import { hasDb, repoRoot } from "@amax/db/testdb";
import type { Viewer } from "@amax/auth";
import { foldWaiting } from "@amax/core";
import { createRegistry } from "@amax/mcp";
import { completeGitHubConnect } from "../contracts";
import gitAccounts from "../module";
import { gitAccountsOverview } from "../overview";
import { ctxFor } from "../server/context";
import { peopleDatabase } from "./people-164";

// 164: an Admin, or a PM for the people on the projects they manage, sees who hasn't connected GitHub.
describe.skipIf(!hasDb)("164 GitHub alerts for others (Postgres)", () => {
  let db: Awaited<ReturnType<typeof peopleDatabase>>;
  const registry = createRegistry([gitAccounts]);
  beforeAll(async () => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-16T08:00:00Z") }); db = await peopleDatabase(); }, 180_000);
  afterAll(() => { vi.useRealTimers(); return db?.drop(); });
  const sent = async (who: string) => ((await gitAccountsOverview(await db.as(who))).waiting ?? []).filter((w) => w.id !== "git-accounts.connect-github");
  // What the summary shows, with no snoozes: the fold applied.
  const alerts = async (who: string) => foldWaiting(await sent(who), () => false);
  // Review round 3: the summary's order, as gatherOverview sorts it (nudges first, oldest first), with the viewer's own nudge mixed in.
  const summary = async (who: string) => ((await gitAccountsOverview(await db.as(who))).waiting ?? [])
    .sort((a, b) => Number(Boolean(b.snoozeDays)) - Number(Boolean(a.snoozeDays)) || a.since.localeCompare(b.since));
  const listed = async (who: string) => ((await registry.call(await db.as(who), "list_people_without_github", {}, { source: "mcp" })) as { name: string }[]).map((p) => p.name);

  it.each([
    ["kasun", "an Engineer"],
    ["ayesha", "a project's manager who isn't a PM"],
  ])("AC4 %s, %s, sees no alert about anyone else", async (who) => {
    expect([await alerts(who), await listed(who)]).toEqual([[], []]);
  });

  it("AC4 a PM sees the people on the projects they manage this month, named with the project, pinned to the person", async () => {
    const rows = await alerts("nimal");
    expect(rows.map((r) => [r.title, r.detail, r.action, r.pin.tool, r.snoozeDays])).toEqual([["Kasun Dias hasn't connected GitHub", "Fleet Tracker · their commits aren't credited to them", "Ask amax · Remind to connect", "get_person", 30]]);
    expect(rows[0].prompt).toBe("Remind Kasun Dias to connect GitHub");
  });

  it("AC5 an Admin sees two people by name, longest first, and the rest as one alert pinned to the full list", async () => {
    const all = await listed("maya");
    const rows = await alerts("maya");
    expect(all).not.toContain("Maya Fernando");
    expect(rows.map((r) => r.title)).toEqual([`${all[0]} hasn't connected GitHub`, `${all[1]} hasn't connected GitHub`, `${all.length - 2} more people haven't connected GitHub`]);
    expect(rows[2].pin).toEqual({ label: "People without GitHub", tool: "list_people_without_github", args: {} });
    // e2e: every alert has Not now, so none of them sorts behind the oldest decisions and out of the summary's six.
    expect(rows.map((r) => r.snoozeDays)).toEqual([30, 30, 30]);
  });

  // Review round 2: "Not now" on a named alert brings the next person forward, and the rest re-count without them.
  it.each([
    [[0], [1, 2]],
    [[0, 1], [2, 3]],
    [[1], [0, 2]],
  ])("AC5 AC7 with named alerts %j snoozed, the summary names people %j and folds the rest", async (snoozed, shown) => {
    const all = await listed("maya");
    expect(all.length).toBeGreaterThanOrEqual(5);
    const given = await summary("maya");
    const hidden = new Set(snoozed.map((n) => given.find((r) => r.title === `${all[n]} hasn't connected GitHub`)!.id));
    const rest = all.length - shown.length - snoozed.length;
    expect(foldWaiting(given, (id) => hidden.has(id)).map((r) => r.title).filter((t) => t !== "Connect GitHub"))
      .toEqual([...shown.map((n) => `${all[n]} hasn't connected GitHub`), `${rest} more ${rest === 1 ? "person hasn't" : "people haven't"} connected GitHub`]);
  });

  it("AC5 AC7 with every named alert but the last snoozed, the last is named and nothing is folded", async () => {
    const all = await listed("maya");
    const given = await summary("maya");
    const last = `${all.at(-1)} hasn't connected GitHub`;
    const hidden = new Set(given.filter((r) => r.fold && !r.fold.more && r.title !== last).map((r) => r.id));
    expect(hidden.size).toBe(all.length - 1);
    expect(foldWaiting(given, (id) => hidden.has(id)).filter((r) => r.fold).map((r) => r.title)).toEqual([last]);
  });

  it("AC7 a snoozed 'more' alert leaves the two named", async () => {
    const given = await sent("maya");
    const more = given.find((r) => r.fold?.more)!.id;
    expect(foldWaiting(given, (id) => id === more).map((r) => r.id.split(":")[0])).toEqual(["git-accounts.missing", "git-accounts.missing"]);
  });

  // Review round 1 (module standard): HR, Delivery and Allocations are optional. Switched off, with their tables still
  // there, the alerts about others go quietly, and the viewer's own nudge is untouched.
  const every = discoverModules(join(repoRoot, "modules"), []);
  afterEach(() => setInstalledModules(every));
  // Final pass: when amax can't tell, the list says why instead of answering "nobody".
  it.each([
    ["hr", "maya", 0, /HR isn't installed/],
    ["hr", "nimal", 0, /HR isn't installed/],
    ["delivery", "nimal", 0, /Delivery and Allocations/],
    ["allocations", "nimal", 0, /Delivery and Allocations/],
    ["delivery", "maya", 3, null],
  ])("AC4 with %s switched off, %s gets %i alerts about others and keeps their own", async (off, who, n, why) => {
    setInstalledModules(every.filter((m) => m !== off));
    const waiting = foldWaiting((await gitAccountsOverview(await db.as(who))).waiting ?? [], () => false);
    expect([waiting.filter((w) => w.id !== "git-accounts.connect-github").length, waiting.some((w) => w.id === "git-accounts.connect-github")]).toEqual([n, true]);
    const list = await registry.call(await db.as(who), "list_people_without_github", {}, { source: "mcp" });
    if (why) expect((list as { unavailable: string }).unavailable).toMatch(why);
    else expect(Array.isArray(list)).toBe(true);
  });

  it("AC4 a managed project that isn't active names nobody, and no alert reads 'undefined'", async () => {
    await db.tx((tx) => tx.execute(sql`update delivery.project set status = 'closed' where name = 'Fleet Tracker'`));
    try { expect([await alerts("nimal"), await listed("nimal")]).toEqual([[], []]); }
    finally { await db.tx((tx) => tx.execute(sql`update delivery.project set status = 'active' where name = 'Fleet Tracker'`)); }
  });

  it("AC5 AC7 the 'more' alert keeps its id while nobody changes; an alert clears once the person connects, and 'more' shows again", async () => {
    const more = async () => (await alerts("maya")).find((r) => r.id.startsWith("git-accounts.missing-more:"))!.id;
    const before = await more();
    expect(await more()).toBe(before);
    const kasun: Viewer = await db.as("kasun");
    const r = (await db.registry.call(kasun, "connect_github", {}, { source: "mcp" })) as { open: { url: string } };
    await completeGitHubConnect(ctxFor(kasun), { state: new URL(r.open.url).searchParams.get("state")!, code: "good" });
    expect([await alerts("nimal"), (await listed("maya")).includes("Kasun Dias")]).toEqual([[], false]);
    expect(await more()).not.toBe(before);
  });
});
