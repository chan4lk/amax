import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { syncSpecclaw } from "../sync/import";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const resolved = () => reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 }));
const moved = { ...reviewed(1, finding("a")), scope: "covered-by" as const, coveredBy: "209-sync-review-findings" };
const CASES = [
  ["a finding moved", 0, resolved(), "building", [0, 1]],
  ["only the scope moved", 1, moved, "building", [1, 0]],
  ["the phase and a finding moved", 2, resolved(), "verified", [1, 1]],
  ["nothing moved", 3, reviewed(1, finding("a")), "building", [0, 0]],
  ["a new change with findings", 4, reviewed(1, finding("a")), "building", [0, 1]],
  ["a new change whose review found nothing", 5, reviewed(1), "building", [0, 1]],
  ["a new change with no findings sent", 6, { scope: "change" as const, coveredBy: null }, "building", [0, 0]],
] as const;

describe.skipIf(!hasDb).each(["push", "self-sync"])("212 findings counted only when a finding moved, by the %s (Postgres)", (path) => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  const records = CASES.slice(0, 4).map((_, i) => specRecord(`60${i}`, reviewed(1, finding("a")), { phase: "building" }));
  const sync = (recs: typeof records) => path === "push" ? d.push(recs)
    : syncSpecclaw(d.db.app, ctxFor(d.maya), { projectKey: "FLT", projectName: "Fleet Tracker", client: "x", records: recs, sha: "abc1234", committedAt: d.at() });
  beforeAll(async () => {
    d = await reviewDb();
    await sync(records);
  }, 120_000);
  afterAll(() => d?.db.t.drop());

  it.each(CASES)("AC2 %s: [updated, findings]", async (_, i, review, phase, want) => {
    records[i] = specRecord(`60${i}`, review, { phase });
    const r = await sync(records);
    expect([r.updated, r.findings]).toEqual(want);
  });
});
