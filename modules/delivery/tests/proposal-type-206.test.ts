import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { createProject, createRelease } from "../server/services";
import { pushSpecclaw } from "../server/push";
import { linkProjectRepo } from "../server/repo-sync";
import { getProject, getRelease, listEnvironments } from "../server/queries";
import { ReleaseBody } from "../ui/ReleasePage";
import { ProposalPage } from "../ui/ProposalPage";
import { ProjectPage } from "../ui/ProjectPage";
import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { viewerForUser } from "@amax/auth";
import { OPEN, T, releaseDb } from "./release-db";
import { readSpecclaw } from "../sync/specclaw";
import { typeNotes } from "../sync/type-line";
import { repoTypeStale } from "../sync/import";

/** A repo with one change whose header holds `header`; its Problem section has a Type line that must be ignored. */
function typedRepo(dir: string, header: string) {
  const root = mkdtempSync(join(tmpdir(), "amax-type-"));
  mkdirSync(join(root, ".specclaw/changes", dir), { recursive: true });
  writeFileSync(join(root, ".specclaw/changes", dir, "change.md"), `# ${dir} title\n\n**Change:** ${dir}${header ? ` · ${header}` : ""} · **Review:** change\n\n## Problem\n\n**Type:** fix\n`);
  return root;
}

describe("206 AC-2 the reader takes the type from the change's header", () => {
  it.each([
    ["**Type:** fix", "fix", null],
    ["**Type:** feature", "feature", null],
    ["**Type:** FIX", "fix", null],
    ["**Type:** `fix`", "fix", null],
    ["", "feature", null],
    ["**Type:** bug", "feature", "bug"],
  ])("AC-2 %j reads as %s", (header, type, unknown) => {
    const [r] = readSpecclaw({ dir: typedRepo("501-a", header), ref: "main@abc" });
    expect({ type: r.type, unknown: r.typeUnknown }).toEqual({ type, unknown });
    expect(typeNotes([r])).toEqual(unknown ? [`501-a: Type "${unknown}" isn't feature or fix, so it syncs as a feature`] : []);
  });
});

type Proposal = { key: string; type: string; typeSetByPerson: boolean };

describe.skipIf(!hasDb)("206 a proposal is a feature or a fix (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  const keys: Record<string, string> = {};
  const tool = (name: string) => mcpTools.find((t) => t.name === name)!;
  const run = <T,>(name: string, args: Record<string, unknown>) => tool(name).run(db.sahan as never, args as never, "mcp") as Promise<T>;
  const proposalPage = async (key: string) => renderToStaticMarkup((await ProposalPage({ viewer: db.sahan, proposalKey: key }))!);
  const releasePage = async (version: string) => {
    const [release, envs, p] = await Promise.all([getRelease(db.sahan, "RTK", version), listEnvironments(db.sahan, "RTK"), getProject(db.sahan, "RTK")]);
    return renderToStaticMarkup(createElement(ReleaseBody, { viewer: db.sahan, release: { ...release!, projectId: p!.project.id }, envs }));
  };
  beforeAll(async () => {
    db = await releaseDb();
    for (const k of ["feature", "fix"]) keys[k] = await db.proposal("RTK");
    await db.t.owner`update delivery.proposal set type = 'fix' where key = ${keys.fix}`;
    await createRelease(db.admin(), { ...OPEN, projectKey: "RTK", version: "v1.0.0", proposalKeys: [keys.feature, keys.fix] });
    await createProject(db.admin(), { key: "TYP", name: "Typed", client: "x", billing: "internal" });
    await linkProjectRepo(db.admin(), { projectKey: "TYP", repoUrl: "github.com/example/typ", defaultBranch: "main" });
  }, 180_000);
  afterAll(() => db?.t.drop());

  it("AC-1 a proposal is a feature unless something says otherwise, and the column takes only feature or fix", async () => {
    const [made] = await db.t.owner`select type, type_set_by_person from delivery.proposal where key = ${keys.feature}`;
    expect(made).toEqual({ type: "feature", type_set_by_person: false });
    await expect(db.t.owner`update delivery.proposal set type = 'bug' where key = ${keys.feature}`).rejects.toThrow(/check/);
  });

  let pushes = 0;
  const record = (dir: string, header: string) => readSpecclaw({ dir: typedRepo(dir, header), ref: "main@abc" })[0];
  const push = (records: unknown[]) => pushSpecclaw(db.sahan, { projectKey: "TYP", repoUrl: "github.com/example/typ", ref: "main",
    sha: `abc12${String(++pushes).padStart(2, "0")}`, committedAt: new Date(Date.now() + pushes * 1000).toISOString(), records: records as never, dryRun: false });
  const typeOf = async (key: string) => (await db.t.owner`select type from delivery.proposal where key = ${key}`)[0]?.type;

  it("AC-3 a push and sync_proposal carry the type; a change whose only difference is its type is synced", async () => {
    await push([record("601-crash", "**Type:** fix"), record("602-export", "")]);
    expect([await typeOf("TYP-601"), await typeOf("TYP-602")]).toEqual(["fix", "feature"]);
    const again = await push([record("601-crash", "**Type:** fix"), record("602-export", "**Type:** fix")]);
    expect(again).toMatchObject({ outcome: "applied", updated: 1, unchanged: 1 });
    expect(await typeOf("TYP-602")).toBe("fix");
    await run("sync_proposal", { projectKey: "TYP", projectName: "Typed", client: "x", key: "TYP-603", title: "A crash", phase: "planned", sourceRef: "603-crash",
      tasks: [], committedAt: new Date().toISOString(), type: "fix" });
    expect(await typeOf("TYP-603")).toBe("fix");
  });

  it("AC-4 a person changes the type in chat: confirmed on a card, audited with their name, and the proposal page says who", async () => {
    await push([record("604-sort", "**Type:** fix")]);
    const card = await tool("update_proposal").card!(db.sahan as never, { key: "TYP-604", type: "feature" } as never);
    expect(card).toMatchObject({ title: "Make TYP-604 a feature", lines: [{ label: "Type", value: "Fix → Feature · later syncs keep it" }] });
    await run("update_proposal", { key: "TYP-604", type: "feature" });
    const [row] = await db.t.owner`select type, type_set_by_person from delivery.proposal where key = 'TYP-604'`;
    expect(row).toEqual({ type: "feature", type_set_by_person: true });
    const [audit] = await db.t.owner`select actor, before, after from core.audit_event where action = 'delivery.proposal.update' and resource_id = (select id::text from delivery.proposal where key = 'TYP-604')`;
    expect(audit).toMatchObject({ actor: `user:${db.sahan.userId}`, before: { type: "fix" }, after: { type: "feature" } });
    expect(await proposalPage("TYP-604")).toMatch(/<dt>Type<\/dt><dd><b>Feature<\/b> <small class="muted">· set by [^<]*Sahan/);
  });

  it("AC-5 a type set in chat survives the next sync, whatever the Type line says", async () => {
    await push([record("604-sort", "**Type:** fix"), record("605-tidy", "")]);
    expect(await typeOf("TYP-604")).toBe("feature");
    await run("update_proposal", { key: "TYP-605", type: "fix" });
    await push([record("604-sort", "**Type:** fix"), record("605-tidy", "**Type:** feature")]);
    expect([await typeOf("TYP-604"), await typeOf("TYP-605")]).toEqual(["feature", "fix"]);
  });

  it("AC-7 the reads give the type, the release page tags fixes and the proposal page says where the type came from", async () => {
    expect(await run<Proposal>("get_proposal", { key: keys.fix })).toMatchObject({ type: "fix", typeSetByPerson: false });
    const listed = await run<Proposal[]>("list_proposals", { projectKey: "RTK" });
    expect(Object.fromEntries(listed.map((p) => [p.key, p.type]))).toMatchObject({ [keys.feature]: "feature", [keys.fix]: "fix" });
    const release = await releasePage("v1.0.0");
    const row = (key: string) => release.slice(release.indexOf(`<b>${key}</b>`), release.indexOf("</li>", release.indexOf(`<b>${key}</b>`)));
    expect(row(keys.fix)).toContain(`<span class="chip">Fix</span>`);
    expect(row(keys.feature)).not.toContain(">Fix<");
    const page = await proposalPage(keys.fix);
    expect(page).toMatch(/<dt>Type<\/dt><dd><b>Fix<\/b> <small class="muted">· the default for a proposal made by hand<\/small>/);
    expect(page).toContain(`data-ask="Make ${keys.fix} a feature"`);
  });

  // Review round 1 (B1): released work keeps the type it shipped as on every sync path, as update_proposal says.
  it.each([
    ["a push", "606-shipped", (k: string) => push([record("606-shipped", "**Type:** fix")]).then(() => k)],
    ["sync_proposal", "607-shipped", (k: string) => run("sync_proposal", { projectKey: "TYP", projectName: "Typed", client: "x", key: k, title: "Shipped", phase: "verified",
      sourceRef: "607-shipped", tasks: [], committedAt: new Date().toISOString(), type: "fix" })],
    ["a push of an unknown type", "608-shipped", (k: string) => push([record("608-shipped", "**Type:** bug")]).then(() => k)],
  ])("B1 %s doesn't change a released proposal's type", async (_n, dir, sync) => {
    const key = `TYP-${dir.slice(0, 3)}`;
    await push([record(dir, "")]);
    await db.t.owner`update delivery.proposal set phase = 'released', released_at = now() where key = ${key}`;
    await sync(key);
    expect(await typeOf(key)).toBe("feature");
  });

  it.each([
    ["released", { phase: "released", type: "feature" }, false],
    ["set by a person", { phase: "verified", type: "feature", type_set_by_person: true }, false],
    ["open with another type", { phase: "verified", type: "feature" }, true],
    ["open with the same type", { phase: "verified", type: "fix" }, false],
  ])("B1 a stored row that is %s is stale for a fix Type line: %s", (_n, cur, stale) => {
    expect(repoTypeStale(cur, { type: "fix" })).toBe(stale);
  });

  // Review round 1 (B3): who set the type is found however many history lines came after it.
  it("B3 the page names who set the type after more than 100 newer history lines", async () => {
    await run("update_proposal", { key: keys.feature, type: "fix" });
    for (let i = 0; i < 101; i++) await run("update_proposal", { key: keys.feature, title: `Retitled ${i}` });
    expect(await proposalPage(keys.feature)).toMatch(/<dt>Type<\/dt><dd><b>Fix<\/b> <small class="muted">· set by [^<]*Sahan/);
  }, 120_000);

  // Review round 1 (B6): asking for the type it already has changes nothing and doesn't stop syncs following the repo.
  it.each([
    ["update_proposal", () => run("update_proposal", { key: "TYP-609", type: "fix" })],
    ["its card", () => tool("update_proposal").propose!(db.sahan as never, { key: "TYP-609", type: "fix" } as never)],
  ])("B6 %s refuses the type the proposal already has", async (_n, ask) => {
    await push([record("609-same", "**Type:** fix")]);
    await expect(ask()).rejects.toThrow("TYP-609 is already a fix");
    expect((await db.t.owner`select type_set_by_person from delivery.proposal where key = 'TYP-609'`)[0]).toEqual({ type_set_by_person: false });
  });

  it("B6 with another edit, the same type is left off the card and doesn't mark the type as set by a person", async () => {
    const key = await db.proposal("RTK");
    const card = await tool("update_proposal").card!(db.sahan as never, { key, title: "Renamed", type: "feature" } as never);
    expect(card.lines.map((l: { label: string }) => l.label)).toEqual(["Title"]);
    await run("update_proposal", { key, title: "Renamed", type: "feature" });
    expect((await db.t.owner`select type, type_set_by_person from delivery.proposal where key = ${key}`)[0]).toEqual({ type: "feature", type_set_by_person: false });
  });

  // Review rounds 2 and 3 (B1): the card's check (propose) and the service refuse the same edits. On released work only a
  // real type change is refused; content needs an open hand-made proposal; nothing changes on a withdrawn one.
  const released = (k: string) => db.t.owner`update delivery.proposal set phase = 'released', released_at = now() where key = ${k}`;
  const withdrawnNow = (k: string) => db.t.owner`update delivery.proposal set withdrawn_at = now(), withdrawn_by = 'user:x', withdraw_reason = 'dropped' where key = ${k}`;
  const fromRepo = (k: string) => db.t.owner`update delivery.proposal set source = 'specclaw', source_ref = ${k} where key = ${k}`;
  it.each([
    ["released, the same type and a new owner", released, (k: string) => ({ key: k, type: "feature", ownerUserId: db.sahan.userId }), null],
    ["released, the same type and a new title", released, (k: string) => ({ key: k, type: "feature", title: "Renamed" }), /shipped history doesn't change/],
    ["released, another type", released, (k: string) => ({ key: k, type: "fix" }), /shipped history doesn't change/],
    ["released, another type and a new owner", released, (k: string) => ({ key: k, type: "fix", ownerUserId: db.sahan.userId }), /shipped history doesn't change/],
    ["withdrawn, another type", withdrawnNow, (k: string) => ({ key: k, type: "fix" }), /was withdrawn/],
    ["withdrawn, a new title", withdrawnNow, (k: string) => ({ key: k, title: "Renamed" }), /was withdrawn/],
    ["from a repo, a new title", fromRepo, (k: string) => ({ key: k, title: "Renamed" }), /comes from specclaw/],
    ["from a repo, another type", fromRepo, (k: string) => ({ key: k, type: "fix" }), null],
  ])("B1 a proposal %s: the card and the service agree", async (_n, state, args, refused) => {
    const key = await db.proposal("RTK");
    await state(key);
    const a: Record<string, unknown> = args(key);
    const [offered, written] = await Promise.allSettled([tool("update_proposal").propose!(db.sahan as never, a as never), run("update_proposal", a)]);
    const why = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? String((r.reason as Error).message) : null);
    if (!refused) expect([why(offered), why(written)]).toEqual([null, null]);
    else {
      expect(why(written)).toMatch(refused);
      expect(why(offered)).toBe(why(written));
    }
  });

  // Final pass (NX2): someone off the project learns nothing of the proposal's state from the card's check.
  it.each([
    ["released", released, { type: "fix" }],
    ["withdrawn", withdrawnNow, { title: "Renamed" }],
    ["a feature asked to be a feature", async () => undefined, { type: "feature" }],
  ])("NX2 the card refuses someone off the project for scope, not because the proposal is %s", async (_n, state, edit) => {
    const key = await db.proposal("RTK");
    await state(key);
    const liam = await withTenant(db.app, T, async (tx) =>
      viewerForUser(tx, T, (await tx.execute(sql`select id from auth.user where email = 'liam@lumenlabs.test'`))[0].id as string));
    const [offered, written] = await Promise.allSettled([tool("update_proposal").propose!(liam as never, { key, ...edit } as never), tool("update_proposal").run(liam as never, { key, ...edit } as never, "mcp")]);
    const why = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? String((r.reason as Error).message) : null);
    for (const r of [offered, written]) {
      expect(why(r)).toMatch(/^forbidden: delivery:proposal:create/);
      expect(why(r)).not.toMatch(/released|withdrawn|already|comes from/);
    }
  });

  // Review round 2 (B1, pre-existing): the proposal page reads a PR's number by the release note's one rule.
  it.each([
    ["https://github.com/example/rtk/pull/212/files", "#212"],
    ["https://dev.azure.com/x/y/_git/z/pullrequest/45?_a=files", "#45"],
    ["https://github.com/example/rtk/pull/9", "#9"],
    ["https://gitlab.com/x/y/-/merge_requests/7/diffs", "#7"],
    ["https://example.test/review/abc", "https://example.test/review/abc"],
    ["https://example.test/builds/build42", "https://example.test/builds/build42"],
  ])("B1 the proposal and project pages show %s as %s", async (pr, label) => {
    const key = await db.proposal("RTK");
    await db.t.owner`update delivery.proposal set meta = meta || ${db.t.owner.json({ pr })} where key = ${key}`;
    expect(await proposalPage(key)).toContain(`>Pull request ${label}</a>`);
    await db.t.owner`update delivery.proposal set meta = meta || ${db.t.owner.json({ pr })} where key = 'TYP-601'`;
    expect(renderToStaticMarkup((await ProjectPage({ viewer: db.sahan, params: { key: "TYP" } }))!)).toContain(`>PR ${label}</a>`);
  });
});
