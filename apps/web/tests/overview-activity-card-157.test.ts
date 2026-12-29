import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActivityFeed } from "../components/overview/ActivityFeed";

const line = { id: "a1", at: "2026-10-16T09:00:00Z", by: "Claude for Nimal", agent: true, text: "finished task 3", detail: null, pin: { label: "line a1", tool: "get_activity", args: { id: "a1" } } };
const executing = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Job ${i + 1}`, id: `r${i}`, shown: "running" as const, startedAt: "2026-12-15T10:02:00Z", actsForName: null }));
const draw = (running: number | null, items = [line], failed: string[] = []) =>
  renderToStaticMarkup(createElement(ActivityFeed, { activity: { items, failed, readable: true }, running: running === null ? null : executing(running) }));
const pins = (html: string) => [...html.matchAll(/data-pin="([^"]+)"/g)].map((m) => JSON.parse(m[1].replace(/&quot;/g, '"')).tool as string);

describe("157 the Agent activity card", () => {
  it.each([
    ["3 runs executing: the badge is pinned to the runs it counts", 3, "3 running", ["list_running_agents", "list_activity", "get_activity"]],
    ["1 run executing", 1, "1 running", ["list_running_agents", "list_activity", "get_activity"]],
    ["none executing: no badge, so no badge pin", 0, null, ["list_activity", "get_activity"]],
    ["runs unreadable: says so, with no count to pin", null, "Running count unavailable", ["list_activity", "get_activity"]],
  ])("AC-10 rule 2, every metric on the card has a pin: %s", (_n, running, badge, tools) => {
    const html = draw(running);
    if (badge) expect(html).toContain(badge);
    else expect(html).not.toContain("running");
    expect(pins(html).sort()).toEqual([...tools].sort());
  });

  it("AC-11 a failed feed is named, and the empty state shows only when nothing failed", () => {
    expect(draw(2, [], ["Delivery"])).toContain("Couldn&#x27;t load agent activity from Delivery.");
    expect(draw(2, [], ["Delivery"])).not.toContain("No agent activity yet");
    expect(draw(2, [])).toContain("No agent activity yet");
  });
});
