import { describe, expect, it } from "vitest";
import { offersOf } from "@amax/mcp";

const ID = "6f1c9a52-3d0e-4b7a-9a51-0c2b8e7d4f10";

// 159 review round 1 (R3): a chip in chat must add a pin its tool can read. Over every registered read tool with a record
// pin spec, the default offer's args parse as that tool's input, or nothing is offered (get_proposal_event needs `line`).
describe("159 AC4 every offered pin can be read by its tool", { timeout: 30_000 }, () => {
  it("AC4 default offers parse as their tool's input, for every pinnable read tool", async () => {
    const { toolRegistry } = await import("../lib/server");
    const tools = toolRegistry().all.filter((t) => t.scope === "read" && t.pin && t.pin !== "view" && !t.offers);
    expect(tools.length).toBeGreaterThan(20);
    const byName = new Map(toolRegistry().all.map((t) => [t.name, t]));
    const bad = tools.flatMap((t) => {
      const spec = t.pin as { id: string };
      const { pins } = offersOf({ ...t, pin: { id: spec.id, of: () => ({ id: ID, label: "Record" }) } }, {}, {});
      return pins.filter((p) => !byName.get(p.tool)!.input.safeParse(p.args).success).map((p) => `${t.name} → ${p.tool} ${JSON.stringify(p.args)}`);
    });
    expect(bad).toEqual([]);
    const event = byName.get("get_proposal_event")!;
    expect(offersOf({ ...event, pin: { id: "proposalId", of: () => ({ id: ID, label: "Line" }) } }, {}, {}).pins).toEqual([]);
    const release = { id: ID, projectKey: "ORB", projectName: "Orbit Notes", version: "v0.12.0" };
    const note = offersOf(byName.get("get_release_note")!, { release, env: "PROD", offered: false, download: null }, { releaseId: ID, env: "prod" });
    for (const p of note.pins) expect(byName.get(p.tool)!.input.safeParse(p.args).success).toBe(true);
  });
});
