import PizZip from "pizzip";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { createRelease, recordDeployment } from "../server/services";
import { getRelease } from "../server/queries";
import { releaseNoteFile } from "../server/release-note-file";
import { prLabel } from "../server/release-note";
import { OPEN, releaseDb } from "./release-db";

type Item = { key: string; type: string; pr?: string };
type Note = { fields: { features: Item[]; fixes: Item[] } };
const words = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" ");
const headings = (xml: string) => [...xml.matchAll(/<w:pStyle w:val="Heading1"\/><\/w:pPr><w:r><w:t xml:space="preserve">([^<]+)</g)].map((m) => m[1]);

// Review round 1: the number of a PR link whatever follows it, on each host's link shape.
it.each([
  ["https://github.com/example/rtk/pull/212", "#212"],
  ["https://github.com/example/rtk/pull/212/files", "#212"],
  ["https://github.com/example/rtk/pull/212#issuecomment-99", "#212"],
  ["https://dev.azure.com/x/y/_git/z/pullrequest/45?_a=files", "#45"],
  ["https://gitlab.com/x/y/-/merge_requests/7/diffs", "#7"],
  ["212", "#212"],
  ["https://example.test/review/abc", "https://example.test/review/abc"],
  ["https://example.test/builds/build42", "https://example.test/builds/build42"],
  ["https://example.test/release-2026", "https://example.test/release-2026"],
  [null, "Not recorded"],
])("206 the note's pull request for %s is %s", (pr, label) => expect(prLabel(pr)).toBe(label));

describe.skipIf(!hasDb)("206 the release note lists new features and bug fixes apart (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  const keys: Record<string, string> = {};
  const docx = async (version: string, env: string) => {
    const out = await releaseNoteFile(db.sahan, { id: (await getRelease(db.sahan, "RTK", version))!.id, env });
    if ("refused" in out) throw new Error(out.reason);
    return new PizZip(out.body).file("word/document.xml")!.asText();
  };
  const ship = async (version: string, proposalKeys: string[]) => {
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: "RTK", version, proposalKeys });
    for (const environment of ["UAT", "Prod"]) await recordDeployment(db.admin(), { projectKey: "RTK", version, environment });
  };
  beforeAll(async () => {
    db = await releaseDb();
    for (const k of ["feature", "fix", "fixNoPr", "onlyFeature", "onlyFix"]) keys[k] = await db.proposal("RTK");
    await db.t.owner`update delivery.project set repo_url = 'github.com/example/rtk' where key = 'RTK'`;
    await db.t.owner`update delivery.proposal set meta = meta || '{"sha":"abc1234"}', synced_commit_at = '2026-01-01T00:00:00Z' where key = ${keys.feature}`;
    await db.t.owner`update delivery.proposal set type = 'fix' where key = any(${[keys.fix, keys.fixNoPr, keys.onlyFix]})`;
    await db.t.owner`update delivery.proposal set meta = meta || '{"pr":"https://github.com/example/rtk/pull/212"}' where key = ${keys.fix}`;
    await ship("v1.0.0", [keys.feature, keys.fix, keys.fixNoPr]);
    await ship("v2.0.0", [keys.onlyFeature]);
    await ship("v3.0.0", [keys.onlyFix]);
  }, 180_000);
  afterAll(() => db?.t.drop());

  it.each([
    ["features and fixes", "v1.0.0", ["1. Release information", "2. Overview", "3. New features", "4. Bug fixes", "5. Known issues", "6. Deployment information"]],
    ["features only", "v2.0.0", ["1. Release information", "2. Overview", "3. New features", "4. Known issues", "5. Deployment information"]],
    ["fixes only", "v3.0.0", ["1. Release information", "2. Overview", "3. New features", "4. Bug fixes", "5. Known issues", "6. Deployment information"]],
  ])("AC-6 a release with %s numbers its sections in order, with no tag or blank cell", async (_n, version, sections) => {
    for (const env of ["prod", "uat"]) {
      const xml = await docx(version, env);
      expect(headings(xml)).toEqual(sections);
      expect(words(xml)).not.toMatch(/\{[#/^]?\w+\}/);
      for (const [cell] of xml.matchAll(/<w:tc>.*?<\/w:tc>/g)) expect(cell).toMatch(/<w:t[ >][^<]+</);
    }
  });

  it("AC-6 fixes are under Bug fixes with their pull request, features under New features, and none in both", async () => {
    const text = words(await docx("v1.0.0", "prod"));
    const [features, fixes] = [text.slice(text.indexOf("3. New features"), text.indexOf("4. Bug fixes")), text.slice(text.indexOf("4. Bug fixes"), text.indexOf("5. Known issues"))];
    expect(features).toContain(keys.feature);
    expect(features).not.toMatch(new RegExp(`${keys.fix}|${keys.fixNoPr}`));
    expect(fixes).toMatch(new RegExp(`${keys.fix} .* #212`));
    expect(fixes).toMatch(new RegExp(`${keys.fixNoPr} .* Not recorded`));
    expect(fixes).not.toContain(keys.feature);
    expect(words(await docx("v3.0.0", "prod"))).toContain("No new features in this release.");
  });

  it("AC-7 get_release_note gives each feature and fix its type", async () => {
    const note = (await mcpTools.find((t) => t.name === "get_release_note")!.run(db.sahan as never, { projectKey: "RTK", version: "v1.0.0", env: "prod" } as never, "mcp")) as Note;
    expect(note.fields.features).toEqual([expect.objectContaining({ key: keys.feature, type: "feature" })]);
    expect(note.fields.fixes.map((f) => [f.key, f.type, f.pr]).sort()).toEqual([[keys.fix, "fix", "#212"], [keys.fixNoPr, "fix", "Not recorded"]].sort());
  });
});
