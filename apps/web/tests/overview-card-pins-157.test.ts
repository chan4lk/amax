import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace() {}, refresh() {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams("") }));
const { ActivityFeed } = await import("../components/overview/ActivityFeed");
const { SeriesChart } = await import("../components/overview/SeriesChart");

const pin = { label: "Hours logged", tool: "get_hours_trend", args: {} };
const series = { id: "hours", title: "Hours logged", pin, kind: "series" as const, labels: ["W41", "W42"], series: [{ name: "Logged by agents", data: [1, 2] }],
  filters: [{ param: "hw", label: "Period", value: "12", options: [{ value: "12", label: "Last 12 weeks" }] }] };
const activity = (running: number | null) => createElement(ActivityFeed, { activity: { items: [], failed: [], readable: true }, running: running === null ? null : Array.from({ length: running }, (_, i) => ({ title: `Job ${i}`, id: `r${i}`, shown: "running" as const, startedAt: "2026-12-15T10:02:00Z", actsForName: null })) });

// Review round 3 (R3): a card's pin shows when the card is hovered only as a direct child of its head
// (`.pinnable:hover>.card-head>.pin`). Inside `.actions` it stays invisible to mouse users.
describe("157 every Overview card head keeps its card pin where hovering the card shows it", () => {
  it.each([
    ["Agent activity, runs executing", activity(3)],
    ["Agent activity, count unavailable", activity(null)],
    ["Hours logged, with its filters", createElement(SeriesChart, { panel: series as never })],
  ])("R3 %s", (_n, card) => {
    const head = renderToStaticMarkup(card).match(/<div class="card-head">.*?<\/h2>(.*)/)![1];
    expect(head.startsWith('<button type="button" class="pin inline"')).toBe(true);
    expect(head).not.toMatch(/class="actions">(?:(?!<\/div>).)*class="pin inline"/);
  });
});
