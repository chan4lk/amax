import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { splitPush } from "../sync/push-batches";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const resolved = () => reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 }));
const next = (n: string, o: object = {}) => specRecord(n, resolved(), { phase: "verified", ...o });

describe.skipIf(!hasDb)("212 a findings batch stores only the review (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  beforeAll(async () => {
    d = await reviewDb();
    await d.push(["610", "611", "612", "620", "621", "622", "630", "631", "632"].map((n) => specRecord(n, reviewed(1, finding("a")), { phase: "building" })));
    await d.db.t.owner`update delivery.proposal set withdrawn_at = now(), withdraw_reason = 'Fictional test withdrawal', meta = meta || '{"withdrawn": true}' where key = 'FLT-620'`;
    await d.db.t.owner`update delivery.proposal set source = 'manual' where key = 'FLT-621'`;
    await d.db.t.owner`update delivery.proposal set source = null where key = 'FLT-622'`;
  }, 120_000);
  afterAll(() => d?.db.t.drop());

  it("AC3 reviewOnly stores findings, never writes the proposal, and its row says only findings", async () => {
    const r = await d.push([next("610")], { reviewOnly: true, sha: "6100000" });
    const [row] = await d.db.t.owner`select created, updated, unchanged, withdrawn, findings from delivery.sync_push where sha = '6100000'`;
    expect([r.findings, r.updated, r.unchanged, (await d.db.row("FLT-610")).phase, await d.states("FLT-610"), { ...row }])
      .toEqual([1, 0, 0, "building", [["F1", "resolved", 1, 2]], { created: 0, updated: 0, unchanged: 0, withdrawn: 0, findings: 1 }]);
  });

  it("AC2 a split push counts a scope move alone once, as updated", async () => {
    const scoped = specRecord("612", { ...reviewed(1, finding("a")), scope: "covered-by", coveredBy: "209-sync-review-findings" }, { phase: "building" });
    const { records, reviewBatches } = splitPush([scoped, specRecord("698")] as never, JSON.stringify([scoped]).length);
    const counts = [];
    for (const [i, batch] of [records, ...reviewBatches].entries()) counts.push(await d.push(batch as never, { sha: "6120000", ...(i ? { reviewOnly: true } : {}) }));
    expect(counts.map((c) => [c.updated, c.findings])).toEqual([[1, 0], [0, 0]]);
  });

  it.each([
    ["a change the main batch would create", "699", [1, 0, 1], {}, {}],
    ["a withdrawn proposal", "620", [1, 1, 0], {}, {}],
    ["a key another source holds", "621", [0, 0, 1], {}, {}],
    ["a key an unreleased hand-made proposal holds, which the main batch moves aside", "622", [1, 0, 1], {}, {}],
    ["a new change a branch says is released, which the main batch refuses", "640", [0, 0, 1], { phase: "released" }, { ref: "specclaw/640-change" }],
  ])("AC3 a preview and an apply of a findings batch agree on %s: [preview findings, apply findings, apply skips]", async (_, n, want, o: object, push: object) => {
    const preview = await d.push([next(n, o)], { reviewOnly: true, dryRun: true, ...push });
    const applied = await d.push([next(n, o)], { reviewOnly: true, ...push });
    expect([preview.findings, applied.findings, applied.skipped.length]).toEqual(want);
  });

  it.each([
    ["a shared number", [next("630"), next("630", { dir: "630-other" })], {}],
    ["an unreadable state.json", [next("631", { unreadable: true })], {}],
    ["a branch's key that main holds for another folder", [next("632", { dir: "632-other" })], { ref: "specclaw/632-other" }],
  ])("AC3 a findings batch's skip for %s doesn't ask a person: the main batch's row already does", async (_, records, o) => {
    const r = await d.push(records, { reviewOnly: true, ...o });
    expect([r.skipped.length, r.needsReview]).toEqual([1, false]);
  });
});
