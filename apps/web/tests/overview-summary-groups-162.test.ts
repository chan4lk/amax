import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OverviewGroup, OverviewWaiting } from "@amax/core";
import { WaitingTable } from "../components/overview/WaitingTable";
import { byAttention } from "../lib/overview";

const row = (id: string, group: OverviewGroup, since: string, extra: Partial<OverviewWaiting> = {}): OverviewWaiting =>
  ({ id, group, title: id, detail: null, context: "Orbit Notes", raisedBy: "amax", agent: true, since, action: "Review", prompt: id, pin: { label: id, tool: "t", args: { id } }, ...extra });
const release = (id: string, since: string, download?: string) => row(id, "release", since, { action: "Export", ...(download ? { download } : {}) });
const releasesPin = { group: "release" as const, pin: { label: "Recently completed releases", tool: "list_recent_releases", args: {} } };
const html = (items: OverviewWaiting[]) => renderToStaticMarkup(createElement(WaitingTable, { items: [...items].sort(byAttention), groups: [releasesPin], now: Date.parse("2026-12-04T12:00:00Z"), viewerId: "u" }));
// 163: the groups are now the card's sections (decisions and approvals together, then alerts, then releases).
const headings = (out: string) => [...out.matchAll(/<h3 id="[^"]+">([^<]+)<\/h3>/g)].map((m) => m[1]);

describe("162 the Overall summary", () => {
  it("AC1 the card is headed Overall summary and keeps Approve selected", () => {
    const out = html([row("d1", "decision", "2026-12-01")]);
    expect(out).toContain("<h2>Overall summary</h2>");
    expect(out).toContain(">Approve selected</button>");
  });

  it.each([
    ["every group, in order", [release("Orbit Notes v0.12.0", "2026-11-20T09:00:00Z"), row("nudge", "alert", "2026-12-03", { snoozeDays: 30 }), row("w42", "approval", "2026-11-30"), row("d1", "decision", "2026-12-01")], ["Pending decisions", "Active alerts", "Recently completed releases"]],
    ["an empty group isn't shown", [row("w42", "approval", "2026-11-30"), row("d1", "decision", "2026-12-01")], ["Pending decisions"]],
    ["releases alone", [release("Orbit Notes v0.12.0", "2026-11-20T09:00:00Z")], ["Recently completed releases"]],
  ])("AC2 %s, each under its heading", (_n, items, groups) => {
    expect(headings(html(items))).toEqual(groups);
  });

  it("AC2 with no rows at all, the card says nothing is waiting", () => {
    const out = html([]);
    expect(out).toContain("Nothing is waiting on you.");
    expect(out).not.toContain("<table");
  });

  it("AC3 releases show newest first with their day, and the group is pinned to list_recent_releases", () => {
    const out = html([release("Fleet Tracker v1.7.2", "2026-11-03T10:00:00Z"), release("Orbit Notes v0.12.0", "2026-11-20T09:00:00Z")]);
    expect(out.indexOf("Orbit Notes v0.12.0")).toBeLessThan(out.indexOf("Fleet Tracker v1.7.2"));
    expect(out).toContain('aria-label="Add Recently completed releases to chat"');
  });

  it.each([
    ["a release whose note is offered", "/api/delivery/releases/r1/note?env=prod", true],
    ["a release whose note isn't offered", undefined, false],
  ])("AC4 %s", (_n, download, shown) => {
    const out = html([release("Orbit Notes v0.12.0", "2026-11-20T09:00:00Z", download)]);
    const link = '<a class="btn sm" href="/api/delivery/releases/r1/note?env=prod" download="" aria-label="Export PROD release note for Orbit Notes v0.12.0">Export</a>';
    expect(out.includes(link)).toBe(shown);
    expect(out).not.toContain('title="Ask amax"');
  });

  it("AC5 only decisions and approvals have a checkbox", () => {
    const out = html([row("d1", "decision", "2026-12-01"), row("w42", "approval", "2026-11-30"), row("nudge", "alert", "2026-12-03", { snoozeDays: 30 }), release("r1", "2026-11-20T09:00:00Z")]);
    expect([...out.matchAll(/aria-label="Select: ([^"]+)"/g)].map((m) => m[1])).toEqual(["w42", "d1"]);
    expect(out).toContain('aria-label="Select all decisions and approvals"');
  });

  it("AC6 six decisions, approvals and alerts are shown, with at most five releases apart", () => {
    const decisions = Array.from({ length: 8 }, (_, i) => row(`d${i}`, "decision", `2026-11-0${i + 1}`));
    // 163 review: the card keeps the shared cap (OVERVIEW_RELEASES) even when a part sends more.
    const releases = Array.from({ length: 7 }, (_, i) => release(`r${i}`, `2026-10-1${i}T09:00:00Z`));
    const out = html([...decisions, ...releases]);
    expect(out.match(/class="os-title">d\d/g)).toHaveLength(6);
    expect(out.match(/class="os-title">r\d/g)).toEqual(["r6", "r5", "r4", "r3", "r2"].map((r) => `class="os-title">${r}`));
    expect(out).toContain("Oldest 6 of 8 shown.");
  });
});
