import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { ctxFor } from "../server/context";
import { listFindings } from "../server/findings";
import { syncSpecclaw } from "../sync/import";
import { readSpecclaw } from "../sync/specclaw";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

describe.skipIf(!hasDb)("209 every sync path stores findings (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  beforeAll(async () => { d = await reviewDb(); }, 120_000);
  afterAll(() => d?.db.t.drop());

  it("AC1 a fingerprint seen in rounds 1 to 3 is one row, and references are never reused", async () => {
    await d.push([specRecord("401", reviewed(1, finding("a")))]);
    await d.push([specRecord("401", reviewed(3, finding("a", { lastRound: 3 }), finding("b", { firstRound: 2, lastRound: 3 })))]);
    await d.push([specRecord("401", reviewed(4, finding("c", { firstRound: 4, lastRound: 4 })))]);
    expect(await d.states("FLT-401")).toEqual([["F1", "resolved", 3, null], ["F2", "resolved", 3, null], ["F3", "open", 4, null]]);
  });

  it("AC3 a change whose only difference is its findings is synced once, then unchanged; the preview says the same and writes nothing", async () => {
    await d.push([specRecord("402", reviewed(1, finding("a")))]);
    const next = [specRecord("402", reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 })))];
    expect(await d.push(next, { dryRun: true })).toMatchObject({ outcome: "preview", updated: 0, findings: 1, unchanged: 0 });
    expect(await d.states("FLT-402")).toEqual([["F1", "open", 1, null]]);
    expect(await d.push(next)).toMatchObject({ outcome: "applied", updated: 0, findings: 1 });
    const audits = await d.audits("delivery.finding.sync");
    expect(await d.push(next)).toMatchObject({ outcome: "unchanged", updated: 0, unchanged: 1 });
    expect([await d.states("FLT-402"), await d.audits("delivery.finding.sync")]).toEqual([[["F1", "resolved", 1, 2]], audits]);
  });

  it.each([
    ["an older plugin's record, with no review data", () => specRecord("403", undefined), {}],
    ["a change whose review files are gone", () => specRecord("403", { scope: "change", coveredBy: null }), {}],
    ["fewer rounds than amax has", () => specRecord("403", reviewed(1)), {}],
    ["an older commit", () => specRecord("403", reviewed(9)), { committedAt: "2026-10-01T00:00:00Z" }],
  ])("AC3 AC4 %s leaves the stored findings alone", async (_, record, o) => {
    await d.push([specRecord("403", reviewed(2, finding("a", { lastRound: 2 })))]);
    await d.push([record()], o);
    expect(await d.states("FLT-403")).toEqual([["F1", "open", 2, null]]);
  });

  it.each([["released in amax", "released"], ["archived in the repo, not yet released in amax", "verified"]])("AC3 a proposal %s keeps its phase and title while its findings update", async (_, phase) => {
    const n = phase === "released" ? "404" : "405";
    await d.push([specRecord(n, reviewed(1, finding("a")))]);
    await d.db.t.owner`update delivery.proposal set phase = ${phase} where key = ${`FLT-${n}`}`;
    const r = await d.push([specRecord(n, reviewed(2, finding("a", { state: "resolved", resolvedRound: 2 })), { phase: "released" })]);
    expect([r.findings, (await d.db.row(`FLT-${n}`)).phase, await d.states(`FLT-${n}`)]).toEqual([1, phase, [["F1", "resolved", 1, 2]]]);
  });

  it("AC3 the repo import and sync_proposal store the same findings", async () => {
    const records = [specRecord("406", reviewed(1, finding("a"))), specRecord("407", { scope: "covered-by", coveredBy: "406-change" })];
    const run = (recs: typeof records) => syncSpecclaw(d.db.app, ctxFor(d.maya), { projectKey: "FLT", projectName: "Fleet Tracker", client: "x", records: recs, sha: "abc1234", committedAt: d.at() });
    expect(await run(records)).toMatchObject({ created: 2 });
    expect(await run(records)).toMatchObject({ updated: 0, unchanged: 2 });
    expect(await run([specRecord("406", reviewed(2, finding("a", { lastRound: 2 }))), records[1]])).toMatchObject({ updated: 0, findings: 1, unchanged: 1 });
    expect((await listFindings(d.maya, { key: "FLT-407" }))!.coveredBy).toBe("FLT-406");
    const sync = mcpTools.find((t) => t.name === "sync_proposal")!;
    const input = sync.input.parse({ projectKey: "FLT", projectName: "Fleet Tracker", client: "x", key: "FLT-406", title: "Change 406", phase: "verified", sourceRef: "406-change", tasks: [], committedAt: d.at(), review: reviewed(3, finding("b")) });
    await sync.run(d.maya as never, input as never, "mcp");
    expect(await d.states("FLT-406")).toEqual([["F1", "resolved", 2, null], ["F2", "open", 1, null]]);
  });

  it("AC4 a covered-by header that can't be read leaves the stored scope and cover alone", async () => {
    await d.push([specRecord("408", { scope: "covered-by", coveredBy: "401-change" })]);
    const root = mkdtempSync(join(tmpdir(), "amax-209-"));
    mkdirSync(join(root, ".specclaw/changes/408-change"), { recursive: true });
    writeFileSync(join(root, ".specclaw/changes/408-change/change.md"), "# Change 408\n\n**Review:** covered-by\n");
    const [read] = readSpecclaw(root);
    await d.push([specRecord("408", read.review)]);
    expect([read.reviewUnreadable, (await listFindings(d.maya, { key: "FLT-408" }))?.scope, (await listFindings(d.maya, { key: "FLT-408" }))?.coveredBy]).toEqual(["its Review header", "covered-by", "FLT-401"]);
  });
});
