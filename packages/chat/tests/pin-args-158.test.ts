import { describe, expect, it } from "vitest";
import { resolvePins } from "../src/resolve";

// 158 final review: a pin is moved onto its record's id only for a tool whose pin spec names a record. A read with no
// spec is read again with every argument it was saved with, and nothing it needs is dropped. (161: get_release_note now
// declares a spec; its pins always carry releaseId, so they keep env too: apps/web/tests/release-note-pin-161.test.ts.)
const tools = [
  { name: "get_note", scope: "read" },
  { name: "list_notes", scope: "read", pin: "view" },
  { name: "get_thing", scope: "read", pin: { id: "thingId", of: (r: { id: string }) => ({ id: r.id, label: "Thing" }) } },
  { name: "get_kept", scope: "read", pin: { id: "thingId", of: (r: { id: string }) => ({ id: r.id, label: "Thing" }), keep: ["env"] } },
];
const calls: { name: string; args: unknown }[] = [];
const registry = {
  toolsFor: () => tools,
  call: async (_v: unknown, name: string, args: Record<string, unknown>) => { calls.push({ name, args }); return { id: "8b0a3c1e-0000-4000-8000-000000000001", ...args }; },
} as never;

describe("158 a pin keeps the arguments its read needs", () => {
  it.each([
    ["no pin spec: every saved argument stays", "get_note", { projectKey: "CON", version: "v1.8.0", env: "uat" }, { projectKey: "CON", version: "v1.8.0", env: "uat" }],
    ["a view: every saved argument stays", "list_notes", { projectKey: "CON", env: "prod" }, { projectKey: "CON", env: "prod" }],
    ["a record's pin by key: moved onto the record's id", "get_thing", { key: "T-1" }, { thingId: "8b0a3c1e-0000-4000-8000-000000000001" }],
    ["161: a pin by key whose spec keeps env: moved onto the id with its env", "get_kept", { key: "T-1", env: "uat" }, { thingId: "8b0a3c1e-0000-4000-8000-000000000001", env: "uat" }],
    ["161: a kept input the pin never had isn't made up", "get_kept", { key: "T-1" }, { thingId: "8b0a3c1e-0000-4000-8000-000000000001" }],
  ])("%s", async (_n, tool, args, after) => {
    calls.length = 0;
    const [r] = await resolvePins(registry, {} as never, [{ label: "Pinned", tool, args }]);
    expect(calls).toEqual([{ name: tool, args }]);
    expect(r.pin.args).toEqual(after);
  });
});
