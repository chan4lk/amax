import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { proposeWrite } from "@amax/chat/engine";
import { hasDb } from "@amax/db/testdb";
import { createRegistry } from "@amax/mcp";
import delivery from "../module";
import { findingOffers } from "../server/finding-offers";
import { getFinding } from "../server/findings";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const registry = createRegistry([delivery]);
const tool = (name: string) => registry.all.find((t) => t.name === name)!;

describe.skipIf(!hasDb)("209 AC-5 a person closes and reopens a finding in chat (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  const propose = (name: string, input: Record<string, unknown>, v = d.maya) => proposeWrite(tool(name), v, input);
  const run = (name: string, input: object, v = d.maya) => registry.call(v, name, input as never, { source: "chat" } as never);
  const get = (ref: string) => getFinding(d.maya, { ref });
  beforeAll(async () => {
    d = await reviewDb();
    await d.push([specRecord("501", reviewed(2, finding("a", { lastRound: 2 }), finding("b", { state: "resolved", resolvedRound: 2 }), finding("c", { lastRound: 2 })))]);
  }, 120_000);
  afterAll(() => d?.db.t.drop());

  it("AC5 closes with a reason through the confirm card, stays closed when a later sync reports it, then reopens", async () => {
    const card = await propose("close_finding", { finding: "FLT-501-F1", reason: "Fixed by FLT-502" });
    expect(card).toMatchObject({ action: { title: "Close FLT-501-F1", look: { confirm: "Close finding" }, lines: expect.arrayContaining([{ label: "Reason", value: "Fixed by FLT-502" }]) } });
    await run("close_finding", { finding: "FLT-501-F1", reason: "Fixed by FLT-502" });
    await d.push([specRecord("501", reviewed(3, finding("a", { lastRound: 3 }), finding("c", { lastRound: 3 })))]);
    expect(await get("FLT-501-F1")).toMatchObject({ state: "closed", lastRound: 3, closeReason: "Fixed by FLT-502", closedBy: expect.stringMatching(/Maya/) });
    expect((await findingOffers(d.maya, { findingId: (await get("FLT-501-F1"))!.id })).map((o) => o.tool)).toEqual(["reopen_finding"]);
    await run("reopen_finding", { finding: "FLT-501-F1" });
    expect(await get("FLT-501-F1")).toMatchObject({ state: "open", closedBy: null, closeReason: null });
    const audits = await d.db.q(sql`select actor, before->>'state' as was, after->>'state' as now, coalesce(after->>'reason', before->>'reason') as reason from core.audit_event where resource = 'delivery.finding' order by seq`);
    expect(audits).toEqual([["open", "closed"], ["closed", "open"]].map(([was, now]) => ({ actor: `user:${d.maya.userId}`, was, now, reason: "Fixed by FLT-502" })));
  });

  it.each([
    ["close_finding", { finding: "FLT-501-F2", reason: "Not needed" }, /already resolved/],
    ["reopen_finding", { finding: "FLT-501-F3" }, /isn't closed/],
    ["close_finding", { finding: "FLT-501-F99", reason: "Not needed" }, /no finding FLT-501-F99/],
  ])("AC5 %s %j is refused before any card, and by the service", async (name, input, why) => {
    expect(await propose(name, input)).toEqual({ refused: { status: "not_proposed", note: expect.stringMatching(why) } });
    await expect(run(name, input)).rejects.toThrow(why);
  });

  it.each([{ finding: "FLT-501-F3" }, { finding: "FLT-501-F3", reason: "  " }])("AC5 %j without a reason isn't accepted, so chat has to ask", (input) => {
    expect(tool("close_finding").input.safeParse(input).success).toBe(false);
  });
});
