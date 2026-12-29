import { describe, expect, it } from "vitest";
import { splitPush } from "../sync/push-batches";
import type { SpecRecord } from "../sync/specclaw";
import { finding, reviewed, specRecord } from "./review-db";

const record = (n: string, findings: number) => specRecord(n, reviewed(1, ...Array.from({ length: findings }, (_, i) => finding(`${n}-${i}`)))) as unknown as SpecRecord;

describe("212 a change whose findings alone are too large for one request", () => {
  it("AC5 is sent with its scope and without its findings, with a note, and no batch is over the limit", () => {
    const max = 4_000;
    const out = splitPush([record("701", 2), record("702", 40), record("703", 3)], max);
    expect(out.notes).toEqual(["702-change: review findings too large to send, so amax keeps the ones it has"]);
    expect(out.records.map((r) => [r.dir, r.review])).toEqual(["701", "702", "703"].map((n) => [`${n}-change`, { scope: "change", coveredBy: null }]));
    expect(out.reviewBatches.flat().map((r) => r.dir)).toEqual(["701-change", "703-change"]);
    expect(Math.max(...out.reviewBatches.map((b) => JSON.stringify(b).length))).toBeLessThanOrEqual(max);
  });
});
