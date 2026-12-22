import { z } from "zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime, defineService } from "@amax/core/server";
import { installAuthorizer, upsertPasswordUser, viewerForUser, type Viewer } from "@amax/auth";
import type { Registry } from "@amax/mcp";
import { answerChip, askFirst, openCard } from "../src/engine";

const T = "00000000-0000-4000-8000-000000000210";
const PINS = [{ label: "Maya (fictional)", tool: "get_person", args: { id: "p1" } }];
const service = defineService({ name: "t.add", action: "x", resource: "x", input: z.object({ name: z.string() }), run: async (_tx, i) => ({ result: i, resourceId: null, after: i }) });
const tools = [
  { name: "add_one", scope: "write", module: "t", service, input: z.object({ name: z.string() }), draft: z.object({ name: z.string().optional() }),
    card: async () => ({ title: "Add", lines: [], form: { fields: [{ name: "name", label: "Name", kind: "text" }] } }) },
  { name: "say_hi", scope: "read", module: "t" },
];
const registry = { toolsFor: () => tools, call: async () => ({ reply: "Hi." }) } as unknown as Registry;

describe.skipIf(!hasDb)("210 review: chat's own lines keep the conversation's pins (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  let maya: Viewer;
  beforeAll(async () => {
    t = await migratedDatabase();
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
    installAuthorizer();
    await t.owner`insert into core.tenant (id, name) values (${T}, 'amax')`;
    const id = await upsertPasswordUser(app, T, { email: "maya@amax.test", name: "Maya (fictional)", roles: ["Admin"], password: "a-long-password-1234" });
    maya = (await withTenant(app, T, (tx) => viewerForUser(tx, T, id)))!;
  });
  afterAll(() => t?.drop());

  const pinned = async () => {
    const [row] = await withTenant(app, T, (tx) => tx.execute(sql`insert into chat.conversation (tenant_id, user_id, pins) values (${T}, ${maya.userId}, ${JSON.stringify(PINS)}::jsonb) returning id`));
    return String((row as { id: string }).id);
  };
  const pinsOf = async (id: string) => ((await withTenant(app, T, (tx) => tx.execute(sql`select pins from chat.conversation where id = ${id}`)))[0] as { pins: unknown }).pins;

  it.each([
    ["askFirst", (id: string) => askFirst(app, maya, { conversationId: id, context: "a suggestion", question: "Shall I?" })],
    ["openCard", (id: string) => openCard(app, registry, maya, { conversationId: id, tool: "add_one", text: "Add a person" })],
    ["answerChip", (id: string) => answerChip(app, registry, maya, { conversationId: id, tool: "say_hi", args: {}, text: "Hello" })],
  ])("%s leaves the saved pins as they were", async (_name, run) => {
    const id = await pinned();
    await run(id);
    expect(await pinsOf(id)).toEqual(PINS);
  });
});
