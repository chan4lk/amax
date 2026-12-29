import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActivityFeed } from "../components/overview/ActivityFeed";
import { RunningBadge } from "../components/overview/RunningBadge";
import { SchedulerNotice } from "../components/workflows/SchedulerNotice";
import type { ListedRun } from "../lib/agent-activity";

const runs = (n: number, shown: ListedRun["shown"] = "running"): ListedRun[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${shown}-${i + 1}`, title: `Run ${i + 1}`, shown, startedAt: "2026-12-15T10:02:00Z", actsForName: i ? null : "Maya Fernando" }));
const badge = (running: ListedRun[] | null, canOpen = true) => renderToStaticMarkup(createElement(RunningBadge, { running, canOpen }));

describe("207 the Overview's running and stalled counts", () => {
  it("AC-3 nothing executing shows no badge; a failed read says the count is unavailable", () => {
    expect(badge([])).toBe("");
    expect(badge(null)).toBe('<span class="chip">Running count unavailable</span>');
  });

  it("AC-3 lists title, start and who each run acts for, at most 5, then how many more", () => {
    const out = badge(runs(7));
    expect(out).toContain("7 running");
    expect(out).not.toContain("stalled");
    expect(out.match(/<li>/g)).toHaveLength(5);
    expect(out).toMatch(/Run 1<\/a> · started [^<]*10:02[^<]* UTC · for Maya Fernando/);
    expect(out).toContain("for amax");
    expect(out).toContain("and 2 more");
  });

  it("AC-4, AC-11 stalled runs have their own count in the problem tone, and each count has its pin", () => {
    const out = badge([...runs(1), ...runs(2, "stalled")]);
    expect(out).toMatch(/class="chip agent"[^>]*>1 running/);
    expect(out).toMatch(/class="chip bad"[^>]*>2 stalled/);
    expect(out.match(/list_running_agents/g)).toHaveLength(2);
    expect(badge(runs(1, "stalled"))).not.toContain("1 running");
  });

  it("AC-5 only a viewer who may open runs gets links", () => {
    expect(badge(runs(1))).toContain('href="/settings/workflows?run=running-1#run-running-1"');
    const plain = badge(runs(1), false);
    expect(plain).not.toContain("href=");
    expect(plain).toContain("Run 1");
  });

  it("AC-9 a line a run wrote links to it, for those viewers only", () => {
    const item = { id: "a", at: "2026-12-15T10:00:00Z", by: "amax", agent: true, text: "flagged a late release", detail: null, pin: { label: "a", tool: "get_activity", args: {} } };
    const card = (runId: string | null, canOpen: boolean) => renderToStaticMarkup(createElement(ActivityFeed, { activity: { items: [{ ...item, runId }], failed: [], readable: true }, running: [], canOpen }));
    expect(card("r-9", true)).toContain("?run=r-9#run-r-9");
    expect(card("r-9", false)).not.toContain("r-9");
    expect(card(null, true)).not.toContain("See the run");
  });

  it("AC-7 the notice shows when the scheduler has stopped or couldn't be checked, and not while it runs", () => {
    const notice = (status: Parameters<typeof SchedulerNotice>[0]["status"]) => renderToStaticMarkup(createElement(SchedulerNotice, { status }));
    expect(notice({ running: true, lastTickAt: "2026-12-15T10:00:00Z" })).toBe("");
    expect(notice(null)).toBe(""); // a viewer it isn't checked for
    expect(notice("unavailable")).toMatch(/Scheduler status unavailable\.<\/b>.*get_scheduler_status/);
    expect(notice({ running: false, lastTickAt: "2026-12-15T09:33:00Z" })).toMatch(/Scheduler not running\.<\/b> The last tick was at [^<]*9:33/);
    expect(notice({ running: false, lastTickAt: null })).toContain("No tick has been recorded yet.");
  });
});
