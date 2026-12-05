import { describe, expect, it, vi } from "vitest";
import type { OverviewLeader, OverviewPanel } from "@amax/core";

vi.mock("../lib/registry", () => ({ installed: [] }));
vi.mock("@amax/agents/server", () => ({ listSuggestions: async () => [] }));
const { mergeGroups } = await import("../lib/overview");

const pin = { label: "p", tool: "t", args: {} };
const leader = (tab: string, extra: Partial<OverviewLeader> = {}): OverviewLeader => ({ tab, person: { name: tab, note: "" }, empty: "", pin, ...extra });
const perf: OverviewPanel = { kind: "metric", key: "delivery.performance", title: "Delivery performance", slot: "aside", order: 20, pin, label: "", value: "5", change: null, leaders: [leader("Shipped")] };
const time = (l: OverviewLeader, group = "delivery.performance") => ({ group, leader: l });
const other: OverviewPanel = { kind: "list", key: "delivery.mine", title: "Your proposals", slot: "aside", order: 10, pin, items: [], href: "/", hrefLabel: "" };

describe("160 AC-6 Time's ranking joins Delivery performance as a tab", () => {
  it.each([
    ["Time is there", [time(leader("Time"))], [["Shipped", false], ["Time", false]]],
    ["no Time (not installed, or no time:read)", [], [["Shipped", false]]],
    ["Time couldn't read its leader", [time(leader("Time", { person: null, failed: true }))], [["Shipped", false], ["Time", true]]],
  ])("%s", (_n, leaders, tabs) => {
    const out = mergeGroups([other, perf], leaders);
    const card = out.find((p) => p.key === "delivery.performance");
    if (card?.kind !== "metric") throw new Error("no card");
    expect(card.leaders.map((l) => [l.tab, Boolean(l.failed)])).toEqual(tabs);
    expect(out.map((p) => p.key)).toEqual(["delivery.mine", "delivery.performance"]);
  });

  it("a ranking whose card isn't there is dropped, never shown alone", () => {
    expect(mergeGroups([other], [time(leader("Time"))]).map((p) => p.key)).toEqual(["delivery.mine"]);
    expect(mergeGroups([perf], [time(leader("Time"), "nowhere")]).find((p) => p.kind === "metric")).toMatchObject({ leaders: [{ tab: "Shipped" }] });
  });
});
