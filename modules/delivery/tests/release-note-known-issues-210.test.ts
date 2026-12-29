import { sql } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { knownIssuesPin } from "../pins";
import { ctxFor } from "../server/context";
import { wordFinding } from "../server/finding-wording";
import type { KnownIssues } from "../server/known-issues";
import { issueFields } from "../server/note-issues";
import { getRelease } from "../server/queries";
import { releaseScopeOf, type NoteFields } from "../server/release-note";
import { renderNote } from "../server/release-note-file";
import { KnownIssuesCard } from "../ui/KnownIssuesCard";
import { headings, noteDb, words, xmlOf } from "./note-db-210";
import { finding, reviewed, specRecord } from "./review-db";

const TEAM = ["`exportNotes()` drops rows in src/export/run.ts", "Null deref at modules/x/y.ts:12", "retry_count stays 0 after a retry", "Crash in sync/notes.ts when rebuildIndex() runs"];
const SAID = "Some notes can be left out of an export.";
const LEAKS = ["src/export", "exportNotes", "modules/x", "retry_count", "sync/notes", "rebuildIndex", "`"];
const flags = (n: number): number[][] => [0, 1].flatMap((a) => (n > 1 ? flags(n - 1).map((r) => [a, ...r]) : [[a]]));

describe.skipIf(!hasDb)("210 the release note's known issues and found-and-fixed lists (Postgres)", () => {
  let d: Awaited<ReturnType<typeof noteDb>>;
  const tool = (env: string) => mcpTools.find((t) => t.name === "get_release_note")!.run(d.maya as never, { projectKey: "FLT", version: "v2.0.0", env } as never, "mcp") as Promise<{ fields: NoteFields; issues: KnownIssues }>;
  beforeAll(async () => {
    d = await noteDb();
    await d.push([
      specRecord("510", reviewed(1, finding("old", { text: TEAM[3] }))),
      specRecord("501", reviewed(2, finding("a", { text: TEAM[0] }), finding("b", { severity: "blocker", state: "resolved", resolvedRound: 2, text: TEAM[1] }), finding("c", { severity: "minor" }), finding("e", { text: TEAM[2] }))),
      specRecord("502", reviewed(1)),
    ]);
    await wordFinding(ctxFor(d.maya), { finding: "FLT-501-F1", wording: SAID });
    await d.ship("v1.0.0", ["FLT-510"]);
    await d.ship("v2.0.0", ["FLT-501", "FLT-502"]);
  }, 180_000);
  afterAll(() => d?.db.t.drop());

  it("AC3 the note prints a person's wording or a neutral line, never a finding's own text, a path or code", async () => {
    for (const env of ["prod", "uat"] as const) {
      const text = words(await d.docx("v2.0.0", env));
      expect(text).toContain(SAID);
      expect(text).toContain("A major issue in Change 501");
      expect(text).toContain("A major issue in Change 510 FLT-510 (v1.0.0)");
      for (const leak of [...TEAM, ...LEAKS]) expect(text).not.toContain(leak);
    }
  });

  it("AC6 the release page's card, its pin (list_known_issues, a view) and get_release_note give the same lists as the note", async () => {
    const r = (await getRelease(d.maya, "FLT", "v2.0.0"))!;
    const [scope, uat, prod, pin] = [(await releaseScopeOf(d.maya, r))!, await tool("uat"), await tool("prod"), knownIssuesPin(r)];
    expect([uat.issues, uat.fields.known.map((k) => k.line), uat.fields.found.length, prod.fields.found.length]).toEqual([scope.issues, scope.issues.known.map((i) => i.line), 1, 0]);
    const pinned = mcpTools.find((t) => t.name === pin.tool)!;
    expect([pinned.pin, await pinned.run(d.maya as never, pin.args as never, "mcp")]).toEqual(["view", { releaseId: r.id, projectKey: "FLT", version: "v2.0.0", ...scope.issues }]);
    const card = renderToStaticMarkup(createElement(KnownIssuesCard, { issues: scope.issues, manage: true, pin }));
    for (const i of [...scope.issues.known, ...scope.issues.fixed]) for (const s of [i.ref, i.text, i.line]) expect(card).toContain(s.replace(/'/g, "&#x27;"));
    expect(card).toMatch(/Ask to word it/);
  });

  it("AC7 the export's audit line names the findings in the note", async () => {
    await d.docx("v2.0.0", "uat");
    const [row] = await d.db.q(sql`select after->'findings' as findings from core.audit_event where action = 'delivery.release.note.exported' order by seq desc limit 1`);
    const { issues } = await tool("uat");
    expect(row.findings).toEqual([...issues.known, ...issues.fixed].map((i) => i.id));
  });

  it("AC8 sections stay numbered without gaps, with no tag or blank cell, in every mix", async () => {
    const { fields: base, issues } = await tool("uat");
    for (const [feat, fix, found, known, gone, url] of flags(6)) {
      const listed = { ...issues, known: known ? issues.known : [], fixed: found ? issues.fixed : [], unavailable: gone ? ["FLT-099"] : [] };
      const fixes = fix ? [{ key: "FLT-1", title: "A fix", pr: "#1", type: "fix" as const }] : [];
      const xml = xmlOf(await renderNote({ ...base, hasFeatures: Boolean(feat), noFeatures: !feat, hasFixes: Boolean(fix), fixes, hasUrls: Boolean(url),
        urls: url ? [{ environment: "UAT", url: "https://uat.example.test" }] : [], ...issueFields(listed, true, fixes.length) }));
      expect(headings(words(xml)).map((h) => Number(h[0]))).toEqual(headings(words(xml)).map((_, i) => i + 1));
      expect(words(xml)).not.toMatch(/\{[#/^]?\w+\}/);
      for (const [cell] of xml.matchAll(/<w:tc>.*?<\/w:tc>/g)) expect(cell).toMatch(/<w:t[ >][^<]+</);
    }
  });
});
