import { sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { ForbiddenError } from "@amax/core/server";
import type { Viewer } from "@amax/auth";
import { mcpTools } from "../mcp";
import type { Finding, ReviewFindings } from "../server/findings";
import { ProposalsPage } from "../ui/ProposalsPage";
import { afxDb, type Db } from "./afx";
import { T } from "./proposal-db";

const tool = (name: string) => mcpTools.find((t) => t.name === name)! as unknown as { run: (v: Viewer, a: object) => Promise<never>; pin: { of: (r: unknown) => { id: string; label: string } | null } };

describe.skipIf(!hasDb)("209 review findings on the proposal page (Postgres)", () => {
  let db: Db, maya: Viewer;
  const page = async (key: string) => renderToStaticMarkup((await ProposalsPage({ viewer: maya, params: { phase: key } })) as never).split('id="review-findings"')[1].split("</section>")[0];
  const list = async (key: string) => (await tool("list_findings").run(maya, { key })) as ReviewFindings;
  const add = (number: number, severity: string, state: string, reason: string | null = null) => db.t.owner`insert into delivery.finding
    (tenant_id, proposal_id, number, fingerprint, severity, body, first_round, last_round, state, resolved_round, closed_by, closed_at, close_reason)
    select ${T}, id, ${number}, ${`fp${number}`}, ${severity}, ${`Finding text ${number}.`}, 1, ${number}, ${state}, ${state === "resolved" ? 3 : null},
      ${state === "closed" ? `user:${maya.userId}` : null}, ${state === "closed" ? "2026-10-12" : null}::timestamptz, ${reason} from delivery.proposal where key = 'AFX-001'`;

  beforeAll(async () => {
    const made = await afxDb();
    ({ db, maya } = made);
    for (const key of ["AFX-002", "AFX-003", "AFX-004"]) await made.proposal(key, "verified", "2026-10-01");
    await add(1, "blocker", "resolved");
    await add(2, "minor", "open");
    await add(3, "major", "closed", "Names are capped");
    await add(4, "major", "open");
    await db.q(sql`update delivery.proposal set review_scope = 'change', review_rounds = 4, review_synced_at = now() where key = 'AFX-001'`);
    await db.q(sql`update delivery.proposal set review_scope = 'covered-by', review_covered_by = '001-first' where key = 'AFX-003'`);
    await db.q(sql`update delivery.proposal set review_scope = 'change', review_rounds = 2, review_synced_at = now() where key = 'AFX-004'`);
  }, 120_000);
  afterAll(() => db?.t.drop());

  it("AC1 AC6 the card lists open findings first, then resolved and closed, with who closed one and why", async () => {
    const r = await list("AFX-001");
    expect(r.findings.map((f) => [f.ref, f.state])).toEqual([["AFX-001-F4", "open"], ["AFX-001-F2", "open"], ["AFX-001-F1", "resolved"], ["AFX-001-F3", "closed"]]);
    const card = await page("AFX-001");
    const at = r.findings.map((f) => card.indexOf(`<b>${f.ref}</b>`));
    expect(at.every((x, i) => x > (at[i - 1] ?? 0))).toBe(true);
    expect(card).toContain("2 open");
    expect(card).toContain("Resolved in round 3");
    expect(card).toMatch(/Closed by Maya [^<]*<small>“Names are capped”/);
  });

  it("AC6 every finding's pin resolves through get_finding to itself", async () => {
    const pins = [...(await page("AFX-001")).matchAll(/data-pin="([^"]+)"/g)].map((m) => JSON.parse(m[1].replace(/&quot;/g, '"'))).filter((p) => p.tool === "get_finding");
    expect(pins).toHaveLength(4);
    for (const p of pins) {
      const f = (await tool("get_finding").run(maya, p.args)) as Finding;
      expect(tool("get_finding").pin.of(f)).toMatchObject({ id: p.args.findingId, label: p.label });
      expect(((await tool("get_finding").run(maya, { ref: f.ref })) as Finding).id).toBe(f.id);
    }
  });

  it.each([["AFX-002", "Review not synced."], ["AFX-003", '<a href="/delivery/proposals/AFX-001">AFX-001</a>'], ["AFX-004", "No findings in 2 rounds."]])("AC6 %s with nothing to list says %s", async (key, says) => {
    expect(await page(key)).toContain(says);
  });

  it("AC6 someone who can't read Delivery can't read findings", async () => {
    await expect(tool("list_findings").run(await db.as("liam"), { key: "AFX-001" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
