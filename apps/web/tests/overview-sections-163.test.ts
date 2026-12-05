import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OverviewGroup, OverviewWaiting } from "@amax/core";
import { WaitingTable } from "../components/overview/WaitingTable";
import { waitBadge } from "../components/overview/WaitingGroup";
import { byAttention } from "../lib/overview";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const row = (id: string, group: OverviewGroup, since: string, extra: Partial<OverviewWaiting> = {}): OverviewWaiting =>
  ({ id, group, title: id, detail: null, context: "Fleet Tracker", raisedBy: "Pipeline", agent: false, since, action: "Review", prompt: id, pin: { label: id, tool: "t", args: { id } }, ...extra });
const releases = { group: "release" as const, pin: { label: "Recently completed releases", tool: "list_recent_releases", args: {} }, href: "/delivery/releases?status=completed" };
const html = (items: OverviewWaiting[]) => renderToStaticMarkup(createElement(WaitingTable, { items: [...items].sort(byAttention), groups: [releases], now: NOW, viewerId: "u" }));
const section = (out: string, id: string) => out.slice(out.indexOf(`aria-labelledby="${id}"`), out.indexOf("</section>", out.indexOf(`aria-labelledby="${id}"`)));

describe("163 the Overall summary in sections", () => {
  it("AC1 each section is labelled by its heading and gives its count; there is no table", () => {
    const out = html([row("d1", "decision", "2026-12-03T12:00:00Z"), row("nudge", "alert", "2026-12-04T00:00:00Z", { snoozeDays: 30 }), row("Orbit Notes v0.12.0", "release", "2026-11-20")]);
    for (const [id, title] of [["os-decisions", "Pending decisions"], ["os-alerts", "Active alerts"], ["os-releases", "Recently completed releases"]]) {
      expect(out).toContain(`<section class="os-sec" aria-labelledby="${id}"><div class="os-sec-head"><h3 id="${id}">${title}</h3><span class="os-count">1</span>`);
    }
    expect(out).not.toContain("<table");
  });

  it.each([
    ["under 2 days, neutral", "2026-12-03T12:00:00Z", { text: "1 d", tone: "", said: "" }],
    ["2 days, amber", "2026-12-02T12:00:00Z", { text: "2 d", tone: "warn", said: ", waiting long" }],
    ["7 days, red and said to be overdue", "2026-11-27T12:00:00Z", { text: "7 d", tone: "bad", said: ", overdue" }],
    ["5 hours", "2026-12-04T07:00:00Z", { text: "5 h", tone: "", said: "" }],
    // Review round 1: the number shown and the tone come from the same day count, at every boundary.
    ["36 hours reads 1 d, neutral", "2026-12-03T00:00:00Z", { text: "1 d", tone: "", said: "" }],
    ["47 hours reads 1 d, neutral", "2026-12-02T13:00:00Z", { text: "1 d", tone: "", said: "" }],
    ["156 hours reads 6 d, amber", "2026-11-28T00:00:00Z", { text: "6 d", tone: "warn", said: ", waiting long" }],
    ["167 hours reads 6 d, amber", "2026-11-27T13:00:00Z", { text: "6 d", tone: "warn", said: ", waiting long" }],
    ["a date that does not parse", "not a date", { text: "–", tone: "", said: ", time unknown" }],
  ])("AC2 the waiting badge: %s", (_n, since, badge) => {
    expect(waitBadge(since, NOW)).toEqual(badge);
  });

  it("AC2 a decision's metadata line, and an approval's tag", () => {
    const out = html([row("FLT-015", "decision", "2026-12-03T12:00:00Z", { raisedBy: "Claude for Kasun", agent: true, detail: "5 tasks" }), row("W42 timesheets", "approval", "2026-11-26T12:00:00Z", { context: "3 people", raisedBy: "Time" })]);
    expect(out).toContain('<div class="os-meta"><span>Fleet Tracker</span><span class="agent">Claude for Kasun</span><span>5 tasks</span></div>');
    expect(out).toContain('W42 timesheets<span class="os-tag">Approval</span>');
    expect(out).toContain('<span class="chip bad">Waiting <time dateTime="2026-11-26T12:00:00Z">8 d</time><span class="sr">, overdue</span></span>');
  });

  it("AC3 Select all and Approve selected sit in the Pending decisions header", () => {
    const head = section(html([row("d1", "decision", "2026-12-03T12:00:00Z"), row("nudge", "alert", "2026-12-04T00:00:00Z", { snoozeDays: 30 })]), "os-decisions").split("</div>")[0];
    expect(head).toContain('aria-label="Select all decisions and approvals"');
    expect(head).toContain(">Approve selected</button>");
  });

  it("AC4 an alert is its own card with its action, Not now and its pin, and no checkbox", () => {
    const alerts = section(html([row("Connect GitHub", "alert", "2026-12-04T00:00:00Z", { snoozeDays: 30, action: "Ask amax · Connect GitHub", detail: "so your commits are credited to you" })]), "os-alerts");
    expect(alerts).toContain('<div class="os-alert"><span class="os-ico" aria-hidden="true">!</span>');
    expect(alerts).toContain(">Ask amax · Connect GitHub</button>");
    expect(alerts).toContain("Not now");
    expect(alerts).toContain('aria-label="Add Connect GitHub to chat"');
    expect(alerts).not.toContain('type="checkbox"');
  });

  it("AC5 the releases header has View all and the group's pin; each release has its success mark", () => {
    const rel = section(html([row("Orbit Notes v0.12.0", "release", "2026-11-20", { detail: "Completed Nov 20", raisedBy: "Claude for Ravi", agent: true })]), "os-releases");
    expect(rel).toContain('<a class="os-viewall" href="/delivery/releases?status=completed">View all<span class="sr"> completed releases</span></a>');
    expect(rel).toContain('aria-label="Add Recently completed releases to chat"');
    expect(rel).toContain('<span class="os-ok" aria-hidden="true">✓</span>');
    // Review round 1: who released it is marked when it is an agent.
    expect(rel).toContain('<div class="os-meta"><span>Completed Nov 20</span><span class="agent">by Claude for Ravi</span></div>');
  });

  // Review round 1: alerts lead the six, so the count and the note about the rest cover what is not shown.
  it.each([
    ["alerts fill the six", 6, 2, { decisions: false, count: null, alerts: "6", note: "Oldest 6 of 8 shown." }],
    ["alerts overflow the six", 8, 2, { decisions: false, count: null, alerts: "8", note: "Oldest 6 of 10 shown." }],
    ["alerts take four of the six", 4, 5, { decisions: true, count: "5", alerts: "4", note: "Oldest 6 of 9 shown." }],
    ["everything fits", 1, 2, { decisions: true, count: "2", alerts: "1", note: null }],
  ])("the count and the overflow note: %s", (_n, nAlerts, nDecisions, want) => {
    const out = html([
      ...Array.from({ length: nAlerts }, (_, i) => row(`a${i}`, "alert", `2026-12-0${i + 1}T00:00:00Z`, { snoozeDays: 30 })),
      ...Array.from({ length: nDecisions }, (_, i) => row(`d${i}`, "decision", `2026-11-0${i + 1}T00:00:00Z`)),
    ]);
    const count = out.match(/<h3 id="os-decisions">Pending decisions<\/h3><span class="os-count">(\d+)</);
    const alerts = out.match(/<h3 id="os-alerts">Active alerts<\/h3><span class="os-count">(\d+)</);
    expect([out.includes('id="os-decisions"'), count?.[1] ?? null, alerts?.[1] ?? null, out.match(/Oldest \d+ of \d+ shown\./)?.[0] ?? null]).toEqual([want.decisions, want.count, want.alerts, want.note]);
  });
});
