import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Viewer } from "@amax/auth";
import { liveDeployment } from "./deployment-status";
import { getRelease, read, type ReleaseRef } from "./queries";
import { clockOf } from "./clock";
import { categoryLabel, dayLabel, releaseDay } from "./release-status";
import { categoriesOf, zoneOf } from "./release-tracking";
import { staleSync, syncStateOf, syncTimeLabel, unattributedOf } from "./release-note-scope";
import { prLabel } from "./pull-request";
import { issueFields } from "./note-issues";
import { knownIssuesOf, type KnownIssues } from "./known-issues";

// 158: a release note for PROD or UAT, filled from the release. One reading for the page's control, the
// get_release_note tool and the download route, so all three give the same answer (AGENTS.md rule 3).

export const NOTE_ENVS = ["prod", "uat"] as const;
export const NoteEnv = z.enum(NOTE_ENVS);
export type NoteEnv = z.infer<typeof NoteEnv>;
export const NOTE_LABEL: Record<NoteEnv, string> = { prod: "PROD", uat: "UAT" };
const NOTE_TITLE: Record<NoteEnv, string> = { prod: "Production Release Note", uat: "UAT Release Note" };

type Release = NonNullable<Awaited<ReturnType<typeof getRelease>>>;
type Deployment = Pick<Release["history"][number], "environment" | "status" | "at" | "voidedAt" | "recordedBy">;
type Env = { name: string; isProd: boolean; url?: string | null };
/** 205 AC-6, AC-7: the environments that complete a note's category. */
const servesNote = (envs: Env[], env: NoteEnv) => envs.filter((e) => categoriesOf(e.name, e.isProd).includes(env));

const liveDeployments = <D extends Deployment>(history: D[]) => history.filter(liveDeployment);

/** The live deployments a note lists, newest first: to the environments that complete its category (release tracking's rule). */
export function noteDeployments<D extends Deployment>(history: D[], envs: Env[], env: NoteEnv): D[] {
  const serves = new Set(servesNote(envs, env).map((e) => e.name));
  return liveDeployments(history).filter((d) => serves.has(d.environment));
}

/**
 * Why a note isn't offered (AC-4), or null when it is: PROD needs a Prod release that is completed, UAT a UAT
 * deployment (Q7). A Dev or UAT release is completed when it reaches its own environment (release tracking), not Prod,
 * so its completion never offers a PROD note (final review).
 */
export function noteRefusal(r: { status: string | null; category: string | null; history: Deployment[] }, envs: Env[], env: NoteEnv): string | null {
  if (env === "prod") {
    if (r.category !== "prod") return `A PROD release note is offered for a Prod release; this is ${r.category ? `a ${categoryLabel(r.category)}` : "an untracked"} release.`;
    return r.status === "completed" ? null : "A PROD release note is offered once the release is completed.";
  }
  return noteDeployments(r.history, envs, "uat").length ? null : "A UAT release note is offered once the release is deployed to UAT.";
}

export const releaseNoteHref = (releaseId: string, env: NoteEnv) => `/api/delivery/releases/${releaseId}/note?env=${env}`;
export const noteFilename = (projectName: string, version: string, env: NoteEnv) => `${projectName}_${NOTE_LABEL[env]} Release Note_${version}.docx`;

/**
 * What a note reads beyond the release, in one transaction through the release's id (review rounds 3 and 4): the
 * project's environments, and Delivery's day rule (the tenant's clock and the project's entity zone, or the zone stored
 * at completion, 128). Never by the project key getRelease read, so a key renamed in between can't lose the rows. Null
 * when the release is gone.
 */
export const noteContext = (v: Viewer, r: Pick<Release, "id" | "completedZone">) =>
  read(v, async (tx) => {
    const [project] = await tx.execute(sql`select p.* from delivery.project p join delivery.release r on r.project_id = p.id where r.id = ${r.id}`);
    if (!project) return null;
    const envs: Env[] = (await tx.execute(sql`select name, is_prod, url from delivery.environment where project_id = ${project.id} order by position`))
      .map((e) => ({ name: e.name as string, isProd: Boolean(e.is_prod), url: (e.url as string | null) ?? null }));
    const [zone, now] = [await zoneOf(tx, project), await clockOf(tx)];
    const releaseZone = r.completedZone ?? zone;
    const [sync, unattributed, issues] = [await syncStateOf(tx, project), await unattributedOf(tx, project.id), await knownIssuesOf(tx, r.id)];
    return { envs, sync, unattributed, issues, zone, days: { today: releaseDay(zone, now), day: (at: string) => releaseDay(releaseZone, at) } };
  });
type Days = NonNullable<Awaited<ReturnType<typeof noteContext>>>["days"];

/** 205 AC-1: a note's proposals are the release's, never a withdrawn one. */
export const noteProposals = (r: Pick<Release, "proposals">) => r.proposals.filter((p) => p.included && !p.withdrawn);

/** AC-8: each proposal in the note and the sync commit it was read at, for the audit line and the tool alike. */
export const noteSources = (r: Pick<Release, "proposals">) => noteProposals(r).map((p) => ({ id: p.id, key: p.key, sha: p.sha }));

// 206 AC-6: a fix's pull request by its number ("#212"), read from the link the sync stored; none is "Not recorded".
export { prLabel };

/**
 * The template's fields (158 AC-3, 205 AC-5, 206 AC-6: fixes apart from features, and the later sections numbered
 * after whichever are there). Every one is filled: a missing pipeline run reads "Not recorded", the URL
 * section is left out when no serving environment has one. A project with no sync says so; its release's proposals
 * (made by hand) are still listed, so the count and the table agree (review round 1).
 */
export function noteFields(viewer: Viewer, r: Release, envs: Env[], env: NoteEnv, days: Days, synced: boolean, issues: KnownIssues) {
  const deployments = noteDeployments(r.history, envs, env);
  const label = (day: string | null | undefined) => dayLabel(day) ?? "";
  const listed = noteProposals(r);
  const features = listed.filter((p) => p.type !== "fix").map((p) => ({ key: p.key, title: p.title, type: "feature" as const }));
  const fixes = listed.filter((p) => p.type === "fix").map((p) => ({ key: p.key, title: p.title, pr: prLabel(p.pr), type: "fix" as const }));
  const urls = servesNote(envs, env).filter((e) => e.url).map((e) => ({ environment: e.name, url: e.url as string }));
  return {
    noteTitle: NOTE_TITLE[env], project: r.projectName, version: r.version, env: NOTE_LABEL[env], preparedBy: viewer.name, preparedOn: label(days.today),
    date: label(env === "prod" ? r.completedDay : deployments[0] && days.day(deployments[0].at)),
    count: String(listed.length), noSync: !synced, hasFeatures: features.length > 0, noFeatures: synced && features.length === 0, features,
    noFeaturesText: listed.length === 0 ? "No proposals in this release." : "No new features in this release.",
    hasFixes: fixes.length > 0, fixes, ...issueFields(issues, env === "uat", fixes.length),
    deployments: deployments.map((d) => ({ environment: d.environment, date: label(days.day(d.at)), by: d.recordedBy, run: d.run ?? "Not recorded" })),
    hasUrls: urls.length > 0, urls, sources: noteSources(r),
  };
}
export type NoteFields = ReturnType<typeof noteFields>;

/** The note for a release the viewer can read, or null when there's none to read (missing or not visible). */
export async function releaseNoteOf(viewer: Viewer, ref: ReleaseRef, env: NoteEnv) {
  const r = await getRelease(viewer, ref.projectKey, ref.version, ref.releaseId);
  if (!r) return null;
  const ctx = await noteContext(viewer, r);
  if (!ctx) return null;
  const { envs, days } = ctx;
  const reason = noteRefusal(r, envs, env);
  const release = { id: r.id, projectKey: r.projectKey, projectName: r.projectName, version: r.version, createdAt: r.createdAt };
  return { release, env: NOTE_LABEL[env], offered: reason === null, reason, fields: reason === null ? noteFields(viewer, r, envs, env, days, ctx.sync.synced, ctx.issues) : null,
    download: reason === null ? releaseNoteHref(r.id, env) : null, filename: noteFilename(r.projectName, r.version, env), ...noteScope(r, ctx) };
}

/**
 * 205 AC-2 to AC-4: what the release page and get_release_note say beside the note: the unattributed proposals, whether
 * the project syncs at all, and whether its latest sync is older than the release's latest live deployment.
 */
export type NoteScope = ReturnType<typeof noteScope>;
/** The same, for the release page, which reads the release first. Null when the release is gone. */
export const releaseScopeOf = async (v: Viewer, r: Release) => {
  const ctx = await noteContext(v, r);
  return ctx ? noteScope(r, ctx) : null;
};

export function noteScope(r: Pick<Release, "history">, ctx: Pick<NonNullable<Awaited<ReturnType<typeof noteContext>>>, "sync" | "unattributed" | "issues" | "zone">) {
  const latest = liveDeployments(r.history)[0]?.at;
  const at = ctx.sync.lastSyncAt;
  return { unattributed: ctx.unattributed, issues: ctx.issues, synced: ctx.sync.synced, lastSyncAt: at, lastSync: ctx.sync.synced ? syncTimeLabel(ctx.zone, at) : null, staleSync: staleSync(ctx.sync, latest) };
}
