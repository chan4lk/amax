import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { ctxFor } from "../server/context";
import { closeFinding } from "../server/finding-state";
import { wordFinding } from "../server/finding-wording";
import { knownIssuesOf } from "../server/known-issues";
import { getRelease } from "../server/queries";
import { createRelease, recordDeployment, voidDeployment } from "../server/services";
import { OPEN, T } from "./release-db";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const covered = (n: string, by: string) => specRecord(n, { scope: "covered-by", coveredBy: `${by}-change` });
const open = (n: string) => specRecord(n, reviewed(1, finding("x"), finding("y", { state: "resolved", resolvedRound: 1 })));
const ALSO: Record<string, string[]> = { "530": ["FLT-550"], "531": ["FLT-534"] };
const NOT_CARRIED = [["v0.6.0", "533", "UAT", "failed"], ["v0.7.0", "532", "UAT", "voided"], ["v0.8.0", "531", "Dev", "deployed"], ["v0.9.0", "530", null, null]] as const;

describe.skipIf(!hasDb)("210 a release's known issues, found-and-fixed and unsynced reviews (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  let hand = "";
  const issues = async (version: string) => {
    const r = (await getRelease(d.maya, "FLT", version))!;
    const k = await withTenant(d.db.app, T, (tx) => knownIssuesOf(tx, r.id));
    return { known: k.known.map((i) => [i.ref, i.from]), fixed: k.fixed.map((i) => i.ref), unavailable: k.unavailable };
  };
  const ctx = () => ctxFor(d.maya);
  const release = (version: string, proposalKeys: string[]) => createRelease(ctx(), { ...OPEN, projectKey: "FLT", version, proposalKeys });
  beforeAll(async () => {
    d = await reviewDb();
    await d.push([
      specRecord("510", reviewed(1, finding("old"), finding("gone", { state: "resolved", resolvedRound: 1 }))),
      specRecord("501", reviewed(2, finding("a"), finding("b", { state: "resolved", resolvedRound: 2 }), finding("c", { severity: "minor" }), finding("d"), finding("e", { severity: "blocker" }))),
      covered("502", "501"), covered("503", "599"), specRecord("504"),
      ...["520", "540", "550", "560", "530", "531", "532", "533"].map(open),
      covered("521", "520"), covered("522", "520"), covered("541", "540"), covered("551", "550"), covered("561", "560"),
      covered("511", "570"), open("570"), covered("534", "580"), open("580"),
    ]);
    await closeFinding(ctx(), { finding: "FLT-501-F4", reason: "Not a defect" });
    await d.db.t.owner`update delivery.proposal set withdrawn_at = now(), withdraw_reason = 'Merged into another change' where key = 'FLT-560'`;
    hand = (await d.db.q(sql`select p.key from delivery.proposal p join delivery.project j on j.id = p.project_id where j.key = 'FLT' and p.source is distinct from 'specclaw' and p.release_id is null order by p.key limit 1`))[0].key as string;
    await d.db.t.owner`update delivery.proposal set phase = 'verified' where key = ${hand}`;
    for (const [version, n, environment, how] of NOT_CARRIED) {
      await release(version, [`FLT-${n}`, ...(ALSO[n] ?? [])]);
      if (!environment) continue;
      await recordDeployment(ctx(), { projectKey: "FLT", version, environment, status: how === "failed" ? "failed" : "deployed" });
      if (how === "voided") await voidDeployment(ctx(), { projectKey: "FLT", version, environment, reason: "Wrong build" });
    }
    await release("v1.0.0", ["FLT-510", "FLT-511"]);
    await recordDeployment(ctx(), { projectKey: "FLT", version: "v1.0.0", environment: "UAT" });
    await release("v2.0.0", ["FLT-501", "FLT-502", "FLT-503", "FLT-504", "FLT-521", "FLT-522", "FLT-541", "FLT-551", "FLT-561", hand]);
    await release("v3.0.0", ["FLT-540"]);
    await d.db.t.owner`update delivery.proposal set withdrawn_at = now(), withdraw_reason = 'Dropped' where key = 'FLT-533'`;
  }, 180_000);
  afterAll(() => d?.db.t.drop());

  it("AC1 AC2 AC5 lists open blockers and majors, each cover's once wherever it is, those carried from earlier releases that reached UAT or Prod, the release's own fixes once, and every unsynced review", async () => {
    expect(await issues("v2.0.0")).toEqual({
      known: [["FLT-501-F5", null], ...["501", "520", "540", "550", "560"].map((n) => [`FLT-${n}-F1`, null]), ["FLT-510-F1", "v1.0.0"], ["FLT-570-F1", "v1.0.0"]],
      fixed: ["FLT-501-F2", "FLT-520-F2", "FLT-540-F2", "FLT-550-F2", "FLT-560-F2"],
      unavailable: ["FLT-503", "FLT-504", hand].sort(),
    });
    expect(await issues("v1.0.0")).toEqual({ known: [["FLT-510-F1", null], ["FLT-570-F1", null]], fixed: ["FLT-510-F2", "FLT-570-F2"], unavailable: [] });
    await wordFinding(ctx(), { finding: "FLT-560-F1", wording: "Some exports are slow." });
    await wordFinding(ctx(), { finding: "FLT-560-F1", wording: null });
    await expect(wordFinding(ctx(), { finding: "FLT-533-F1", wording: "Some exports are slow." })).rejects.toThrow(/FLT-533 was withdrawn/);
  });
});
