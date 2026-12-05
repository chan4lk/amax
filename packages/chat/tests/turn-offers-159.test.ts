import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime } from "@amax/core/server";
import type { McpToolDef } from "@amax/core";
import { installAuthorizer, upsertPasswordUser, viewerForUser, type Viewer } from "@amax/auth";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { createRegistry } from "@amax/mcp";
import { chatTurn } from "../src/engine";

// 159: a turn returns what its reads offer (downloads and pins) from their results; a failed read offers nothing.
const T = "00000000-0000-4000-8000-000000000159";
const R = "6f1c9a52-3d0e-4b7a-9a51-0c2b8e7d4f10";
const read = { permission: "", scope: "read" as const, readOnly: true };
const tools = [
  { ...read, name: "get_thing", description: "A thing.", input: z.object({ thingId: z.string().uuid() }), pin: { id: "thingId", of: (r: { id: string; name: string }) => ({ id: r.id, label: r.name }) },
    run: async (_v: unknown, a: { thingId: string }) => ({ id: a.thingId, name: "Orbit Notes v0.12.0" }) },
  { ...read, name: "get_note", description: "A note.", input: z.object({ thingId: z.string().uuid() }),
    offers: (r: { id: string }) => ({ files: [{ href: `/api/notes/${r.id}`, label: "Download PROD .docx", name: "Download PROD release note" }, { href: "https://evil.test/x", label: "x", name: "x" }],
      pins: [{ label: "Orbit Notes v0.12.0", tool: "get_thing", args: { thingId: r.id } }, { label: "PROD note", tool: "get_note", args: { thingId: r.id } }] }),
    run: async (_v: unknown, a: { thingId: string }) => ({ id: a.thingId }) },
  { ...read, name: "get_broken", description: "Fails.", input: z.object({ thingId: z.string().uuid().optional() }), pin: { id: "thingId", of: () => ({ id: R, label: "Never" }) }, run: async () => { throw new Error("boom"); } },
] as unknown as McpToolDef[];
const call = (id: string, name: string, input: object) => ({ toolCalls: [{ type: "tool_use" as const, id, name, input }] });

describe.skipIf(!hasDb)("159 turn offers (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  let maya: Viewer;
  const registry = createRegistry([{ id: "x", mcpTools: tools }]);
  beforeAll(async () => {
    t = await migratedDatabase();
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
    installAuthorizer();
    await t.owner`insert into core.tenant (id, name) values (${T}, 'amax')`;
    await t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true)`;
    const id = await upsertPasswordUser(app, T, { email: "maya@amax.test", name: "Maya (fictional)", roles: ["Admin"], password: "a-long-password-1234" });
    maya = (await withTenant(app, T, (tx) => viewerForUser(tx, T, id)))!;
  });
  afterAll(() => t?.drop());

  it("AC4 AC5 the turn offers in-app downloads and up to 3 new pins from reads that ran, newest first", async () => {
    configureAi({ db: app, model: "m", provider: fakeProvider([
      () => call("a1", "get_broken", {}), () => call("a2", "get_thing", { thingId: R }), () => call("a3", "get_note", { thingId: R }), () => ({ text: "Here it is." }),
    ]) });
    const turn = await chatTurn(app, registry, maya, { text: "Release note for ORB v0.12.0, PROD", pins: [{ label: "PROD note", tool: "get_note", args: { thingId: R } }] });
    expect(turn.downloads).toEqual([{ href: `/api/notes/${R}`, label: "Download PROD .docx", name: "Download PROD release note" }]);
    expect(turn.pinOffers).toEqual([{ label: "Orbit Notes v0.12.0", tool: "get_thing", args: { thingId: R } }]);
    configureAi({ db: app, model: "m", provider: fakeProvider([() => ({ text: "Nothing read." })]) });
    expect(await chatTurn(app, registry, maya, { text: "Hi" })).toMatchObject({ downloads: [], pinOffers: [] });
  });
});
