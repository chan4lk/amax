import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PizZip from "pizzip";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { mcpTools } from "../mcp";
import { createProject, createRelease, markSynced, recordDeployment } from "../server/services";
import { pushSpecclaw } from "../server/push";
import { linkProjectRepo } from "../server/repo-sync";
import { getProject, getRelease, listEnvironments } from "../server/queries";
import { releaseNoteFile } from "../server/release-note-file";
import { releaseScopeOf } from "../server/release-note";
import { environmentCard } from "../server/write-cards";
import { unattributedPin } from "../pins";
import { ReleaseBody } from "../ui/ReleasePage";
import { OPEN, releaseDb } from "./release-db";

type Note = { offered: boolean; unattributed: { key: string }[]; synced: boolean; staleSync: boolean; lastSync: string | null; lastSyncAt: string | null; fields: { sources: { id: string; key: string; sha: string | null }[] } };
const words = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" ");

describe.skipIf(!hasDb)("205 a release note lists exactly its release, in a template with no blank fields (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  const keys: Record<string, string> = {};
  const tool = (name: string) => mcpTools.find((t) => t.name === name)!;
  const note = (project: string, version: string, env: string) => tool("get_release_note").run(db.sahan as never, { projectKey: project, version, env } as never, "mcp") as Promise<Note>;
  const docx = async (project: string, version: string, env: string) => {
    const out = await releaseNoteFile(db.sahan, { id: (await getRelease(db.sahan, project, version))!.id, env });
    if ("refused" in out) throw new Error(out.reason);
    return new PizZip(out.body).file("word/document.xml")!.asText();
  };
  const page = async (project: string, version: string) => {
    const [release, envs, p] = await Promise.all([getRelease(db.sahan, project, version), listEnvironments(db.sahan, project), getProject(db.sahan, project)]);
    return renderToStaticMarkup(createElement(ReleaseBody, { viewer: db.sahan, release: { ...release!, projectId: p!.project.id }, envs, scope: await releaseScopeOf(db.sahan, release!) }));
  };
  const ship = async (project: string, version: string, proposalKeys: string[]) => {
    await createRelease(db.admin(), { ...OPEN, category: "prod", projectKey: project, version, proposalKeys });
    for (const environment of ["UAT", "Prod"]) await recordDeployment(db.admin(), { projectKey: project, version, environment });
  };
  beforeAll(async () => {
    db = await releaseDb();
    for (const k of ["one", "two", "gone", "loose", "loosegone"]) keys[k] = await db.proposal("RTK");
    await db.t.owner`update delivery.project set repo_url = 'github.com/example/rtk' where key = 'RTK'`;
    await db.t.owner`update delivery.proposal set meta = meta || '{"sha":"abc1234"}', synced_commit_at = '2026-01-01T00:00:00Z' where key = ${keys.two}`;
    await ship("RTK", "v1.0.0", [keys.one]);
    await ship("RTK", "v2.0.0", [keys.two, keys.gone]);
    await db.t.owner`update delivery.proposal set withdrawn_at = now(), withdraw_reason = 'dropped' where key = any(${[keys.gone, keys.loosegone]})`;
    await tool("upsert_environment").run(db.sahan as never, { projectKey: "RTK", name: "Prod", url: "https://rtk.example.test" } as never, "mcp");
    for (const key of ["NSY", "LNK"]) await createProject(db.admin(), { key, name: `Project ${key}`, client: "x", billing: "internal" });
    keys.hand = await db.proposal("NSY");
    await ship("NSY", "v1.0.0", []);
    await ship("NSY", "v1.1.0", [keys.hand]);
    await tool("link_project_repo").run(db.sahan as never, { projectKey: "LNK", repoUrl: "https://github.com/example/lnk", defaultBranch: "main" } as never, "mcp");
    await ship("LNK", "v1.0.0", []);
  }, 180_000);
  afterAll(() => db?.t.drop());

  it("AC-1 release 2's note holds none of release 1's proposals, and no withdrawn one", async () => {
    const text = words(await docx("RTK", "v2.0.0", "prod"));
    expect(text).toContain(keys.two);
    expect(text).not.toContain(keys.one);
    expect(text).not.toContain(keys.gone);
    expect(words(await docx("RTK", "v1.0.0", "prod"))).toContain(keys.one);
  });

  it("AC-2 a verified proposal in no release is listed on the page and in chat, never in the note", async () => {
    expect((await note("RTK", "v2.0.0", "prod")).unattributed.map((p) => p.key)).toEqual([keys.loose]);
    expect(await page("RTK", "v2.0.0")).toMatch(new RegExp(`Verified, not in any release[\\s\\S]*${keys.loose}`));
    expect(words(await docx("RTK", "v2.0.0", "prod"))).not.toContain(keys.loose);
  });

  it.each([
    ["no proposals: the line, no table", "v1.0.0", "Proposals in this release: 0", false],
    ["a proposal added by hand: the line, and the proposal listed under the count", "v1.1.0", "Proposals in this release: 1", true],
  ])("AC-3 a project with no sync says so, never with blank tables or a count the note doesn't list: %s", async (_n, version, count, listed) => {
    const text = words(await docx("NSY", version, "prod"));
    expect(text).toContain("No development records are synced for this project.");
    expect(text).toContain(count);
    expect(text.includes("Reference")).toBe(listed);
    expect(text.includes(keys.hand)).toBe(listed);
    expect((await note("NSY", version, "prod")).synced).toBe(false);
    expect(await page("NSY", version)).toContain("No development records are synced for this project");
  });

  it("AC-3 a linked repo that never synced isn't a sync, and a deployment doesn't make it stale (review rounds 1, 2)", async () => {
    expect(await note("LNK", "v1.0.0", "prod")).toMatchObject({ synced: false, staleSync: false });
    const html = await page("LNK", "v1.0.0");
    expect(html).toContain("No development records are synced for this project");
    expect(html).not.toContain("Synced before the last deployment");
  });

  // Review round 2: every real sync path stamps its time. Each runs before a deployment (stale), then after it (not).
  const synced = (key: string, n: string) => ({ projectKey: key, projectName: `Project ${key}`, client: "x", key: `${key}-${n}`, title: `Synced ${n}`,
    phase: "verified", sourceRef: `${n}-synced`, tasks: [], meta: { sha: "def5678" }, committedAt: new Date().toISOString() });
  const spec = (n: string, title = `Pushed ${n}`) => ({ number: n, dir: `${n}-pushed`, title, lane: "", module: "", phase: "verified", approved: true, claim: null, hard: [], optional: [],
    tasksDone: 0, tasksTotal: 0, tasks: [], acs: 0, pr: null, verdict: null, done: false, status: "ready", waiting: [], updatedAt: null, releasedAt: null,
    source: "main@def5678", unreadable: false, duplicate: false, owner: null });
  let pushes = 0;
  const push = (key: string, records: unknown[]) => pushSpecclaw(db.sahan, { projectKey: key, repoUrl: `github.com/example/${key.toLowerCase()}`, ref: "main",
    sha: `def5678${String(++pushes).padStart(2, "0")}`, committedAt: new Date().toISOString(), records: records as never, dryRun: false });
  it.each([
    ["sync_proposal", "SPA", async () => { await tool("sync_proposal").run(db.sahan as never, synced("SPA", "001") as never, "mcp"); return ["SPA-001"]; },
      async () => { await tool("sync_proposal").run(db.sahan as never, { ...synced("SPA", "001"), title: "Synced again" } as never, "mcp"); }],
    ["markSynced (an unchanged proposal)", "SPB", async () => { await tool("sync_proposal").run(db.sahan as never, synced("SPB", "001") as never, "mcp"); return ["SPB-001"]; },
      async () => { await markSynced(db.admin(), { projectKey: "SPB", keys: ["SPB-001"], committedAt: new Date().toISOString() }); }],
    ["a push, one proposal changed and one unchanged", "SPC", async () => {
      await createProject(db.admin(), { key: "SPC", name: "Project SPC", client: "x", billing: "internal" });
      await linkProjectRepo(db.admin(), { projectKey: "SPC", repoUrl: "github.com/example/spc", defaultBranch: "main" });
      await push("SPC", [spec("001"), spec("002")]);
      return ["SPC-001", "SPC-002"]; },
      async () => { await push("SPC", [spec("001", "Pushed again"), spec("002")]); }],
  ])("AC-4 %s stamps when it ran: before the deployment it's stale, after it it isn't (review round 2)", async (_n, key, first, again) => {
    const proposalKeys = await first();
    await ship(key, "v1.0.0", proposalKeys);
    expect((await note(key, "v1.0.0", "prod")).staleSync).toBe(true);
    await again();
    const n = await note(key, "v1.0.0", "prod");
    const deployed = (await getRelease(db.sahan, key, "v1.0.0"))!.history[0].at;
    expect(n.staleSync).toBe(false);
    expect(n.lastSyncAt! >= deployed).toBe(true);
  });

  it.each([
    ["an applied push before the deployment", "2026-01-01T00:00:00Z", null, true, "Jan 2026"],
    ["a file sync after an older push: the later one counts (review round 1)", "2026-01-01T00:00:00Z", "2099-01-01T00:00:00Z", false, "2099"],
    ["a push after the deployment", "2099-01-01T00:00:00Z", null, false, "2099"],
    ["a file sync before the deployment, no push", null, "2026-01-01T00:00:00Z", true, "Jan 2026"],
    ["synced records with no sync time on record: stale, time unknown (review round 1)", null, null, true, "at an unknown time"],
  ])("AC-4 the latest sync against the latest deployment: %s", async (_n, pushedAt, syncedAt, stale, shown) => {
    await db.t.owner`delete from delivery.sync_push where project_id = (select id from delivery.project where key = 'RTK')`;
    if (pushedAt) await db.t.owner`insert into delivery.sync_push (tenant_id, project_id, at, actor_id, actor_kind, repo_url, ref, sha, committed_at, outcome)
      select tenant_id, id, ${pushedAt}, 'ci', 'service', 'github.com/example/rtk', 'main', 'abc1234', ${pushedAt}, 'applied' from delivery.project where key = 'RTK'`;
    await db.t.owner`update delivery.proposal set synced_at = ${syncedAt} where key = ${keys.two}`;
    const n = await note("RTK", "v2.0.0", "prod");
    expect(n).toMatchObject({ synced: true, staleSync: stale, lastSync: expect.stringContaining(shown) });
    expect((await page("RTK", "v2.0.0")).includes(`Synced before the last deployment: the latest sync was ${n.lastSync}`)).toBe(stale);
  });

  it.each(["prod", "uat"])("AC-5 the %s note has no Reviewed row, issue type, priority, patch notes, tag or blank cell", async (env) => {
    const xml = await docx("RTK", "v2.0.0", env);
    expect(words(xml)).not.toMatch(/Reviewed|Issue type|Priority|Patch notes|URL:|\{[#/^]?\w+\}/);
    expect(words(xml)).toContain("Proposals in this release: 1");
    expect(words(xml)).toContain("Not recorded");
    for (const [cell] of xml.matchAll(/<w:tc>.*?<\/w:tc>/g)) expect(cell).toMatch(/<w:t[ >][^<]+</);
  });

  it("AC-6 the URL section shows a URL set in chat and is left out without one; a bad URL is refused", async () => {
    expect(words(await docx("RTK", "v2.0.0", "prod"))).toMatch(/Environment URL .*https:\/\/rtk\.example\.test/);
    expect(words(await docx("RTK", "v2.0.0", "uat"))).not.toContain("Environment URL");
    expect((await listEnvironments(db.sahan, "RTK")).find((e) => e.name === "Prod")!.url).toBe("https://rtk.example.test");
    await expect(tool("upsert_environment").run(db.sahan as never, { projectKey: "RTK", name: "UAT", url: "ftp://x" } as never, "mcp")).rejects.toThrow();
  });

  it("AC-7 PROD and UAT list the same proposals and only their own deployments and URL", async () => {
    const [prod, uat] = [words(await docx("RTK", "v2.0.0", "prod")), words(await docx("RTK", "v2.0.0", "uat"))];
    expect(prod).toMatch(/Pipeline run Prod /);
    expect(prod).not.toMatch(/Pipeline run .*UAT/);
    expect(uat).toMatch(/Pipeline run UAT /);
    expect(uat).not.toMatch(/Pipeline run .*Prod|rtk\.example/);
    for (const text of [prod, uat]) expect(text).toContain(keys.two);
  });

  it("AC-2 the unattributed card pins the project's list as a view, read by list_unattributed_proposals (review rounds 1, 2)", async () => {
    const release = (await getRelease(db.sahan, "RTK", "v2.0.0"))!;
    const pin = unattributedPin(release);
    expect(await page("RTK", "v2.0.0")).toContain(pin.label);
    expect(tool(pin.tool).pin).toBe("view");
    const read = (await tool(pin.tool).run(db.sahan as never, pin.args as never, "mcp")) as { proposals: { key: string }[] };
    expect(read.proposals.map((p) => p.key)).toEqual([keys.loose]);
  });

  it.each([
    ["the URL alone", { name: "Prod", url: "https://a.example.test" }, "Set RTK Prod's URL to https://a.example.test", "Set URL"],
    ["clearing it", { name: "Prod", url: null }, "Clear RTK Prod's URL", "Clear URL"],
    ["a move and a URL", { name: "Prod", position: 1, url: "https://a.example.test" }, "Move RTK Prod to position 1, and set RTK Prod's URL to https://a.example.test", "Move"],
    ["a rename and a URL", { name: "UAT", rename: "Staging", url: "https://s.example.test" }, "Rename RTK UAT to Staging, and set RTK Staging's URL to https://s.example.test", "Rename"],
  ])("AC-6 the confirm card names a URL change: %s (review round 1)", async (_n, a, headline, button) => {
    const c = JSON.stringify(await environmentCard(db.sahan, { projectKey: "RTK", ...a }));
    expect(c).toContain(headline);
    expect(c).toContain(`"${button}"`);
  });

  it("AC-8 the audit line lists the proposals and their sync commits, as get_release_note does", async () => {
    await docx("RTK", "v2.0.0", "prod");
    const [row] = await db.t.owner`select after from core.audit_event where action = 'delivery.release.note.exported' order by seq desc limit 1`;
    const sources = (await note("RTK", "v2.0.0", "prod")).fields.sources;
    expect(sources).toEqual([{ id: expect.any(String), key: keys.two, sha: "abc1234" }]);
    expect((row.after as { proposals: unknown }).proposals).toEqual(sources);
  });
});
