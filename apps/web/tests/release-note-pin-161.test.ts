import { describe, expect, it } from "vitest";
import { resolvePins } from "@amax/chat";
import { checkPinSpec, type Registry } from "@amax/mcp";
import { z } from "zod";

const ID = "6f1c9a52-3d0e-4b7a-9a51-0c2b8e7d4f10";
const note = (projectName: string, version: string, createdAt = "2026-10-01T09:00:00.000Z") => ({ release: { id: ID, projectKey: "ORB", projectName, version, createdAt }, env: "PROD", offered: true,
  reason: null, download: `/api/delivery/releases/${ID}/note?env=prod`, filename: "x.docx", fields: null });
const saved = { label: "PROD release note · Orbit Notes v0.12.0", tool: "get_release_note", args: { releaseId: ID, env: "prod" } };

// 161: a release note's pin names its release by id (059), and chat reads a saved note pin again with every argument it
// was saved with, env included, because the pin already carries releaseId.
describe("161 a release note pin resolves by its release id", { timeout: 30_000 }, () => {
  const withRead = async (read: unknown, pin: { label: string; tool: string; args: Record<string, unknown> } = saved, savedAt?: Date) => {
    const { toolRegistry } = await import("../lib/server");
    const tool = toolRegistry().all.find((t) => t.name === "get_release_note")!;
    const calls: unknown[] = [];
    const registry = { toolsFor: () => [tool], call: async (_v: unknown, _n: string, args: unknown) => (calls.push(args), read) } as unknown as Registry;
    const [r] = await resolvePins(registry, { userId: "u" } as never, [pin], savedAt);
    return { tool, pin: r.pin, calls };
  };

  it("AC1 get_release_note declares a record pin spec on releaseId", async () => {
    const { tool } = await withRead(note("Orbit Notes", "v0.12.0"));
    expect(tool.pin).toMatchObject({ id: "releaseId" });
  });

  it.each([
    ["unchanged", note("Orbit Notes", "v0.12.0"), "PROD release note · Orbit Notes v0.12.0"],
    ["after the project was renamed", note("Orbit Notebooks", "v0.12.0"), "PROD release note · Orbit Notebooks v0.12.0"],
  ])("AC2 %s: read again with releaseId and env, and labelled from the note", async (_n, read, label) => {
    const { pin, calls } = await withRead(read);
    expect(calls).toEqual([{ releaseId: ID, env: "prod" }]);
    expect(pin).toMatchObject({ label, tool: "get_release_note", args: { releaseId: ID, env: "prod" } });
    expect(pin.unavailable).toBeFalsy();
  });

  it("AC2 a pin whose release is gone keeps its arguments and isn't relabelled", async () => {
    const { pin } = await withRead(null);
    expect(pin).toMatchObject({ label: saved.label, args: { releaseId: ID, env: "prod" } });
  });

  // Final review (161): a pin saved by project key and version is moved onto the release's id, keeping its env, and a
  // release made again under the same version after the pin was saved isn't the one it named.
  const SAVED_AT = new Date("2026-11-01T00:00:00Z");
  it.each([
    ["prod", "prod", note("Orbit Notes", "v0.12.0"), { releaseId: ID, env: "prod" }],
    ["uat", "uat", note("Orbit Notes", "v0.12.0"), { releaseId: ID, env: "uat" }],
    ["prod, the release made again after the pin was saved", "prod", note("Orbit Notes", "v0.12.0", "2026-11-20T09:00:00.000Z"), null],
  ])("AC2 a pin by project key and version, env %s", async (_n, env, read, args) => {
    const { pin } = await withRead(read, { label: "PROD release note · Orbit Notes v0.12.0", tool: "get_release_note", args: { projectKey: "ORB", version: "v0.12.0", env } }, SAVED_AT);
    if (args) expect([pin.args, pin.unavailable]).toEqual([args, undefined]);
    else expect(pin).toMatchObject({ unavailable: true });
  });

  it.each([
    ["an input it doesn't have", ["lang"]],
    ["its own id", ["releaseId"]],
  ])("AC1 a pin spec can't keep %s", (_n, keep) => {
    const input = z.object({ releaseId: z.string().uuid(), env: z.string() });
    expect(() => checkPinSpec({ name: "t", scope: "read", input, pin: { id: "releaseId", of: () => null, keep } } as never)).toThrow(/keeps/);
  });
});
