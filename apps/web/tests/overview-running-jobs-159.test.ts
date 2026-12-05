import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ScheduleView } from "@amax/workflows/server";
import { RunningBadge } from "../components/overview/RunningBadge";
import { AgentJobsCard } from "../components/agents/AgentJobsCard";
import type { RunningJob } from "../lib/agent-activity";

const on = (n: number): RunningJob[] => Array.from({ length: n }, (_, i) => ({ title: `Job ${i + 1}`, nextRunAt: "2026-12-04T10:00:00Z", timezone: "UTC" }));
const badge = (running: RunningJob[] | null) => renderToStaticMarkup(createElement(RunningBadge, { running }));
const job = (title: string, enabled: boolean, lastRunAt: string | null): ScheduleView =>
  ({ id: title, name: title, title, description: null, cron: "0 * * * *", timezone: "UTC", entity: null, enabled, lastError: null, nextRunAt: "2026-12-04T10:00:00Z", lastRunAt, lastStatus: null, lastSummary: null });

describe("159 which agents are running", () => {
  it("AC6 the badge links to the Agent jobs card, named from its visible text, with its pin as its own control", () => {
    const out = badge(on(4));
    expect(out).toContain('<a class="chip agent" href="/suggestions#agent-jobs" aria-describedby="running-jobs">4 running<span class="sr"> agent jobs: see which</span></a>');
    expect(out).toMatch(/<\/a><button type="button" class="pin inline" aria-label="Add Agent jobs to chat"/);
  });

  it("AC7 hover and focus list the jobs that are on, at most 5, then how many more", () => {
    const out = badge(on(7));
    expect(out).toContain('role="tooltip" id="running-jobs"');
    expect(out.match(/<li>/g)).toHaveLength(5);
    expect(out).toContain("<li>Job 1 · next ");
    expect(out).toContain("and 2 more");
    expect(badge(on(3))).not.toContain("more");
    expect(badge([{ title: "Inbox scan", nextRunAt: null, timezone: null }])).toContain("<li>Inbox scan</li>");
  });

  it("AC8 the Agent jobs card is the link's target, lists the jobs that are on first, and says when each ran and runs next", () => {
    const out = renderToStaticMarkup(createElement(AgentJobsCard, { jobs: [job("Paused job", false, "2026-11-28T08:00:00Z"), job("Inbox scan", true, "2026-12-04T09:00:00Z"), job("New job", true, null)], canSwitch: false }));
    expect(out).toContain('id="agent-jobs"');
    expect([...out.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1])).toEqual(["Inbox scan", "New job", "Paused job"]);
    expect(out).toMatch(/Last ran [^<]+ · Next [^<]+<\/small>/);
    expect(out).toMatch(/Not run yet · Next [^<]+<\/small>/);
  });

  it("AC9 157's states stay: no badge when none are on, and unavailable when the jobs couldn't be read", () => {
    expect(badge(on(0))).toBe("");
    expect(badge(null)).toBe('<span class="chip">Running count unavailable</span>');
  });
});
