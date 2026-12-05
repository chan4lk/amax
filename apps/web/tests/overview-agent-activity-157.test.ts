import { describe, expect, it } from "vitest";
import type { ActivityItem } from "@amax/core";
import type { Viewer } from "@amax/auth";
import { agentActivity, runningAgents } from "../lib/agent-activity";

const viewer = (role: string): Viewer => ({ tenantId: "t", userId: "u-maya", name: "Maya", email: "", assignments: [{ role: role as "Admin", legalEntityIds: null, departments: null }], actualRoles: [role as "Admin"], managedProjects: [], assignedProjects: [], reports: [] });
const admin = viewer("Admin");
const line = (id: string, agent: boolean, day: number): ActivityItem =>
  ({ id, at: `2026-10-${String(day).padStart(2, "0")}T09:00:00Z`, by: agent ? "Claude for Nimal" : "Ayesha", agent, text: id, detail: null, pin: { label: id, tool: "t", args: {} } });
const people = Array.from({ length: 40 }, (_, i) => line(`p${i}`, false, 28 - (i % 20)));
const feed = (id: string, all: ActivityItem[]) => ({ id, title: id, activity: async (_v: never, limit: number, opts?: { agentOnly?: boolean }) => all.filter((i) => !opts?.agentOnly || i.agent).slice(0, limit) });

describe("157 Agent activity on the Overview", () => {
  it.each([
    ["agent lines older than 40 people lines in one module", [feed("delivery", [...people, line("a1", true, 2), line("a2", true, 3)])], ["a2", "a1"]],
    ["two modules, newest 10 agent lines across both", [feed("delivery", Array.from({ length: 8 }, (_, i) => line(`d${i}`, true, 1 + i))), feed("time", Array.from({ length: 8 }, (_, i) => line(`t${i}`, true, 11 + i)))], ["t7", "t6", "t5", "t4", "t3", "t2", "t1", "t0", "d7", "d6"]],
    ["a module that ignores agentOnly still shows no people", [{ id: "x", activity: async () => [line("p", false, 20), line("a", true, 19)] }], ["a"]],
  ])("AC-9 only agent items, newest first, at most 10: %s", async (_n, modules, ids) => {
    const { items } = await agentActivity(admin, modules);
    expect(items.map((i) => i.id)).toEqual(ids);
  });

  it("AC-10 the running badge counts enabled agent jobs, and is 0 for a viewer who can't read them", async () => {
    const job = (title: string, enabled: boolean) => ({ title, enabled, nextRunAt: null, timezone: null });
    const jobs = async () => [job("Nudges", true), job("Paused", false), job("Inbox scan", true)];
    expect((await runningAgents(admin, "suggestions:read", jobs))?.map((j) => j.title)).toEqual(["Nudges", "Inbox scan"]);
    expect(await runningAgents(viewer("Nobody"), "suggestions:read", jobs)).toEqual([]);
  });

  it("AC-11 a failed feed is named, not shown as no activity; a failed job count is unavailable, not zero; no readable feed hides the card", async () => {
    expect(await agentActivity(admin, [{ id: "delivery", title: "Delivery", activity: async () => { throw new Error("db down"); } }])).toEqual({ items: [], failed: ["Delivery"], readable: true });
    expect(await runningAgents(admin, "suggestions:read", async () => { throw new Error("scheduler down"); })).toBeNull();
    expect(await agentActivity(viewer("Nobody"), [feed("delivery", people)])).toEqual({ items: [], failed: [], readable: false });
  });
});
