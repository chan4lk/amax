import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { splitPush } from "../sync/push-batches";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

describe.skipIf(!hasDb)("211 the push's counts and findings it stores (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  beforeAll(async () => { d = await reviewDb(); }, 120_000);
  afterAll(() => d?.db.t.drop());

  it("AC3 a change whose phase, scope and findings change counts once in updated and once in findings, whole or split, as stored", async () => {
    await d.push([specRecord("501", reviewed(1, finding("a")), { phase: "building" }), specRecord("502", reviewed(1, finding("a")), { phase: "building" })]);
    const next = (n: string) => specRecord(n, { ...reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 })), scope: "covered-by", coveredBy: "209-sync-review-findings" });
    const at = d.at();
    await d.push([next("501")], { sha: "5010000", committedAt: at });
    const { records, reviewBatches } = splitPush([next("502"), specRecord("599")] as never, JSON.stringify([next("502")]).length);
    for (const batch of [records, ...reviewBatches]) await d.push(batch as never, { sha: "5020000", committedAt: at });
    const stored = await d.db.t.owner`select sha, sum(updated)::int as updated, sum(findings)::int as findings from delivery.sync_push where sha in ('5010000', '5020000') group by sha order by sha`;
    expect(stored.map((r) => [r.sha, r.updated, r.findings])).toEqual([["5010000", 1, 1], ["5020000", 1, 1]]);
  });

  it.each([
    ["released in the repo, not in amax", "503", "verified", "released", {}, [["F1", "resolved", 1, 2]]],
    ["held at a later phase in amax", "504", "verified", "building", {}, [["F1", "resolved", 1, 2]]],
    ["from an older commit", "505", "building", "building", { committedAt: "2026-10-01T00:00:00Z" }, [["F1", "open", 1, null]]],
  ])("AC1 a refused change %s: its findings follow the repo unless the commit is older", async (_, n, stored, pushed, o, want) => {
    await d.push([specRecord(n, reviewed(1, finding("a")), { phase: "building" })]);
    await d.db.t.owner`update delivery.proposal set phase = ${stored} where key = ${`FLT-${n}`}`;
    const r = await d.push([specRecord(n, reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 })), { phase: pushed })], o);
    expect([r.skipped.length, await d.states(`FLT-${n}`)]).toEqual([1, want]);
  });
});
