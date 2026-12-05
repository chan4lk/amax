import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { listActivity } from "../server/activity";
import { mcpTools } from "../mcp";
import { releaseDb } from "./release-db";

describe.skipIf(!hasDb)("157 Delivery's agent-only activity read (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  beforeAll(async () => { db = await releaseDb(); }, 120_000);
  afterAll(() => db?.t.drop());

  it("AC-9 agentOnly leaves out what people did themselves, in the read and in list_activity, the card's pin", async () => {
    const all = await listActivity(db.maya, 50);
    expect(all.some((i) => !i.agent && i.text === "promoted Contoso v2.4.0 to QA")).toBe(true);
    const agents = await listActivity(db.maya, 50, { agentOnly: true });
    expect(agents.length).toBe(all.filter((i) => i.agent).length);
    expect(agents.every((i) => i.agent)).toBe(true);
    const tool = mcpTools.find((t) => t.name === "list_activity")!;
    const viaPin = (await tool.run(db.maya as never, { agentOnly: true, limit: 10 } as never, "mcp")) as { agent: boolean }[];
    expect(viaPin.length).toBeGreaterThan(0);
    expect(viaPin.every((i) => i.agent)).toBe(true);
  });
});
