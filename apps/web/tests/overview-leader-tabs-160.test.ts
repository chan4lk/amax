import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OverviewLeader } from "@amax/core";
import { LeaderTabs } from "../components/overview/LeaderTabs";

const pin = (tool: string) => ({ label: tool, tool, args: {} });
const shipped: OverviewLeader = { tab: "Shipped", person: { name: "Nimal Silva", note: "4 proposals shipped to Prod" }, empty: "No completed proposals this month", pin: pin("get_shipped_leaders") };
const time: OverviewLeader = { tab: "Time", person: { name: "Ayesha Rahman", note: "142.5 h logged this month" }, empty: "No hours logged this month", pin: pin("get_hours_leaders") };
const html = (leaders: OverviewLeader[]) => renderToStaticMarkup(createElement(LeaderTabs, { leaders }));

describe("160 the top contributor's tabs", () => {
  it("AC1 a tab list with Shipped selected and alone in the Tab order, its panel labelled by it and pinned", () => {
    const out = html([shipped, time]);
    expect(out).toContain('role="tablist" aria-label="Top contributor by"');
    expect(out.match(/role="tab"[^>]*aria-selected="true"[^>]*tabindex="0"[^>]*>Shipped</)).not.toBeNull();
    expect(out.match(/role="tab"[^>]*aria-selected="false"[^>]*tabindex="-1"[^>]*>Time</)).not.toBeNull();
    const tab = out.match(/id="([^"]+-tab-0)"/)![1];
    expect(out).toContain(`aria-labelledby="${tab}"`);
    expect(out).toContain("Nimal Silva");
    expect(out).toContain('aria-label="Add get_shipped_leaders to chat"');
    expect(out).not.toContain("Ayesha Rahman");
  });

  it.each([
    ["no one shipped", { ...shipped, person: null }, "No completed proposals this month"],
    ["no hours", { ...time, person: null }, "No hours logged this month"],
    ["Time couldn't read it", { ...time, failed: true }, "Couldn&#x27;t load"],
  ])("AC5 %s: the tab says so, without a pin", (_n, leader, text) => {
    const out = html([leader, shipped]);
    expect(out).toContain(`class="leader-empty">${text}<`);
    expect(out).toContain('role="tablist"');
    expect(out).not.toMatch(/role="tabpanel"[^>]*>.*Add get_/);
  });

  it("AC6 one ranking shows without a tab list", () => {
    const out = html([shipped]);
    expect(out).not.toContain("tablist");
    expect(out).toContain("Nimal Silva");
  });
});
