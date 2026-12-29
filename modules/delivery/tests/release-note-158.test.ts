import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PizZip from "pizzip";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Viewer } from "@amax/auth";
import { mcpTools } from "../mcp";
import { createRelease, recordDeployment, voidDeployment } from "../server/services";
import { getProject, getRelease, listEnvironments } from "../server/queries";
import { DOCX, releaseNoteFile } from "../server/release-note-file";
import { ReleaseBody } from "../ui/ReleasePage";
import { OPEN, releaseDb } from "./release-db";

const TITLE = `Tags {x} {#a} <b> & "q"`;
const ESCAPED = "Tags {x} {#a} &lt;b&gt; &amp; &quot;q&quot;";
const text = (body: Uint8Array) => new PizZip(body).file("word/document.xml")!.asText();
const plain = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");

describe.skipIf(!hasDb)("158 a release note exports as Word, for PROD and UAT (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  let id: (version: string) => Promise<string>;
  const file = (v: Viewer, version: string | null, env?: string) => (version ? id(version) : Promise.resolve("00000000-0000-4000-8000-000000000000")).then((x) => releaseNoteFile(v, { id: x, env }));
  beforeAll(async () => {
    db = await releaseDb();
    id = async (version) => (await getRelease(db.sahan, "RTK", version))!.id;
    const p = await db.proposal("RTK");
    // 205: the note lists features only for a project with a sync source.
    await db.t.owner`update delivery.project set repo_url = 'github.com/example/rtk' where key = 'RTK'`;
    await db.t.owner`update delivery.proposal set title = ${TITLE} where key = ${p}`;
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: "RTK", version: "v1.0.0", proposalKeys: [p] });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.0.0", environment: "UAT" });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.0.0", environment: "Prod" });
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: "RTK", version: "v1.1.0" });
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: "RTK", version: "v1.2.0" });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.2.0", environment: "UAT" });
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: "RTK", version: "v1.3.0" });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.3.0", environment: "UAT" });
    await voidDeployment(db.admin(), { projectKey: "RTK", version: "v1.3.0", environment: "UAT", reason: "wrong build" });
    // Final review: a Dev or a UAT release is completed by reaching its own environment, never Prod.
    await createRelease(db.admin(), { ...OPEN, category: "dev", projectKey: "RTK", version: "v1.4.0" });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.4.0", environment: "Dev" });
    await createRelease(db.admin(), { ...OPEN, category: "uat", projectKey: "RTK", version: "v1.5.0" });
    await recordDeployment(db.admin(), { projectKey: "RTK", version: "v1.5.0", environment: "UAT" });
  }, 120_000);
  afterAll(() => db?.t.drop());

  it.each(["prod", "uat"])("AC-1 AC-3 AC-9 the %s template is filled: tags replaced, none left, blanks blank, a title stays literal text", async (env) => {
    const out = await file(db.sahan, "v1.0.0", env);
    if ("refused" in out) throw new Error(out.reason);
    const xml = text(out.body), words = plain(xml);
    expect(words).toContain("Release tracking");
    expect(words).toContain("v1.0.0");
    expect(words).toContain(`${db.sahan.name}`);
    expect(xml).toContain(ESCAPED);
    expect(words.replace(ESCAPED, "")).not.toMatch(/\{[#/]?\w+\}|V1\.0|&lt;(Date|Project Name)&gt;/);
    expect(words).toMatch(new RegExp(`Pipeline run${env === "prod" ? "Prod" : "UAT"}\\d+ \\w+ \\d{4}`));
    expect(words).toContain(env === "prod" ? "Production Release Note" : "UAT Release Note");
    expect(words).toContain("3. New features");
  });

  it.each([
    ["a completed release, PROD", "v1.0.0", "prod", null],
    ["a completed release, UAT", "v1.0.0", "uat", null],
    ["no UAT deployment, PROD", "v1.1.0", "prod", "once the release is completed"],
    ["no UAT deployment, UAT", "v1.1.0", "uat", "once the release is deployed to UAT"],
    ["deployed to UAT, not completed, PROD", "v1.2.0", "prod", "once the release is completed"],
    ["deployed to UAT, not completed, UAT", "v1.2.0", "uat", null],
    ["its UAT deployment voided, UAT", "v1.3.0", "uat", "once the release is deployed to UAT"],
    ["a completed Dev release, PROD", "v1.4.0", "prod", "for a Prod release; this is a Dev release"],
    ["a completed UAT release, PROD", "v1.5.0", "prod", "for a Prod release; this is a UAT release"],
    ["a completed UAT release, UAT", "v1.5.0", "uat", null],
  ])("AC-4 AC-5 offered or not, the tool and the download agree: %s", async (_n, version, env, why) => {
    const tool = mcpTools.find((t) => t.name === "get_release_note")!;
    const note = (await tool.run(db.sahan as never, { projectKey: "RTK", version, env } as never, "mcp")) as { offered: boolean; reason: string | null; download: string | null; release: { id: string } };
    const out = await file(db.sahan, version, env);
    expect(note.offered).toBe(why === null);
    if (why === null) {
      expect(note.download).toBe(`/api/delivery/releases/${note.release.id}/note?env=${env}`);
      expect(out).toMatchObject({ contentType: DOCX, filename: `Release tracking_${env.toUpperCase()} Release Note_${version}.docx` });
    } else {
      expect(note.reason).toContain(why);
      expect(out).toEqual({ refused: "conflict", reason: note.reason });
    }
    // 161: the pin names the release by id (059); a saved note pin keeps its env (apps/web/tests/release-note-pin-161.test.ts).
    expect(tool.pin).toMatchObject({ id: "releaseId" });
  });

  it.each([
    ["an env that isn't prod or uat", () => file(db.sahan, "v1.0.0", "dev"), "invalid"],
    ["no env", () => file(db.sahan, "v1.0.0"), "invalid"],
    ["a release that doesn't exist", () => file(db.sahan, null, "prod"), "not_found"],
    ["an id that isn't one", () => releaseNoteFile(db.sahan, { id: "nope", env: "prod" }), "not_found"],
    ["a viewer who can't read Delivery", () => file({ ...db.sahan, assignments: [] }, "v1.0.0", "prod"), "not_found"],
  ])("AC-2 refused: %s", async (_n, run, refused) => {
    expect(await run()).toMatchObject({ refused });
  });

  it("AC-6 each export writes delivery.release.note.exported with the release, env and viewer", async () => {
    const release = await id("v1.2.0");
    await file(db.maya, "v1.2.0", "uat");
    const [row] = await db.t.owner`select resource_id, after, actor from core.audit_event where action = 'delivery.release.note.exported' order by seq desc limit 1`;
    expect(row).toMatchObject({ resource_id: release, after: { env: "uat" } });
    expect(JSON.stringify(row.actor)).toContain(db.maya.userId);
  });

  it("AC-7 the Deployments card offers PROD and UAT downloads; one not offered is disabled with its reason", async () => {
    const [release, envs, project] = await Promise.all([getRelease(db.sahan, "RTK", "v1.2.0"), listEnvironments(db.sahan, "RTK"), getProject(db.sahan, "RTK")]);
    const html = renderToStaticMarkup(createElement(ReleaseBody, { viewer: db.sahan, release: { ...release!, projectId: project!.project.id }, envs }));
    expect(html).toContain('role="group" aria-label="Export release note"');
    expect(html).toMatch(/<button class="btn sm" type="button" disabled="" aria-describedby="rel-note-why-prod">PROD \.docx<\/button>/);
    expect(html).toContain('<p class="muted rel-why"><span id="rel-note-why-prod">A PROD release note is offered once the release is completed.</span></p>');
    expect(html).toContain(`href="/api/delivery/releases/${release!.id}/note?env=uat" download="">UAT .docx<span class="sr"> release note download</span></a>`);
  });
});
