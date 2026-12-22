import { z } from "zod";
import { describe, expect, it } from "vitest";
import { defineService } from "@amax/core/server";
import { ToolError, type RegisteredTool } from "@amax/mcp";
import { proposeWrite } from "../src/engine";

const service = defineService({ name: "sample.propose", action: "x", resource: "x", input: z.object({ key: z.string() }), run: async (_tx, i) => ({ result: i, resourceId: null, after: i }) });
const seen = (draft: boolean) => {
  const calls: unknown[] = [];
  const tool = { name: "set_up", description: "Set up.", input: z.object({ key: z.string() }), ...(draft ? { draft: z.object({ key: z.string().optional() }) } : {}),
    permission: "", scope: "write", module: "t", service, run: async () => null,
    propose: async (_v: unknown, _i: unknown, at?: unknown) => { calls.push(at); throw new ToolError("stop here", "invalid_input"); } } as unknown as RegisteredTool;
  return { tool, calls };
};

describe("210 review: only the model's draft of a card skips the fill-in checks", () => {
  it.each([
    ["a single card from a tool with a draft", true, undefined, { draft: true }],
    ["an option of a choice card", true, { id: "c1", label: "Which one?" }, undefined],
    ["a tool with no draft schema", false, undefined, undefined],
  ])("%s", async (_name, draft, choice, want) => {
    const { tool, calls } = seen(draft);
    await proposeWrite(tool, {} as never, { key: "NWP" }, choice as never);
    expect(calls).toEqual([want]);
  });
});
