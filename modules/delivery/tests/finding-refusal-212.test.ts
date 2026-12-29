import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { proposeWrite } from "@amax/chat/engine";
import { hasDb } from "@amax/db/testdb";
import { createRegistry } from "@amax/mcp";
import delivery from "../module";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const registry = createRegistry([delivery]);
const tool = (name: string) => registry.all.find((t) => t.name === name)!;

describe.skipIf(!hasDb)("212 a finding someone can't act on reads like one that doesn't exist (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  beforeAll(async () => {
    d = await reviewDb();
    await d.push([specRecord("501", reviewed(1, finding("a")))]);
  }, 120_000);
  afterAll(() => d?.db.t.drop());

  it.each([
    ["close_finding", { reason: "Not needed" }],
    ["reopen_finding", {}],
  ])("AC1 %s gives one refusal for a missing ref and one on a project the person can't manage", async (name, extra) => {
    const kasun = await d.db.as("kasun");
    const answer = async (ref: string) => {
      const input = { finding: ref, ...extra };
      const proposed = await proposeWrite(tool(name), kasun, input);
      const ran = await registry.call(kasun, name, input as never, { source: "chat" } as never).then(() => "ran", (e: Error) => e.message);
      return [JSON.stringify(proposed).replaceAll(ref, "REF"), ran.replaceAll(ref, "REF")];
    };
    const [missing, theirs] = [await answer("FLT-501-F99"), await answer("FLT-501-F1")];
    expect(theirs).toEqual(missing);
    expect(missing[0]).toMatch(/no finding REF you can close or reopen/);
  });
});
