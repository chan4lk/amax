import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ScheduleView } from "@amax/workflows/server";
import { AgentJobsCard } from "../components/agents/AgentJobsCard";

const job = (title: string, enabled: boolean, lastRunAt: string | null): ScheduleView =>
  ({ id: title, name: title, title, description: null, cron: "0 * * * *", timezone: "UTC", entity: null, enabled, lastError: null, nextRunAt: "2026-12-04T10:00:00Z", lastRunAt, lastStatus: null, lastSummary: null });

// The badge now counts runs, not schedules: overview-running-207.test.ts.
describe("159 which agent jobs are on", () => {
  it("AC8 the Agent jobs card lists the jobs that are on first, and says when each ran and runs next", () => {
    const out = renderToStaticMarkup(createElement(AgentJobsCard, { jobs: [job("Paused job", false, "2026-11-28T08:00:00Z"), job("Inbox scan", true, "2026-12-04T09:00:00Z"), job("New job", true, null)], canSwitch: false }));
    expect(out).toContain('id="agent-jobs"');
    expect(out).toContain("2 jobs on</span>");
    expect([...out.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1])).toEqual(["Inbox scan", "New job", "Paused job"]);
    expect(out).toMatch(/Last ran [^<]+ · Next [^<]+<\/small>/);
    expect(out).toMatch(/Not run yet · Next [^<]+<\/small>/);
  });
});
