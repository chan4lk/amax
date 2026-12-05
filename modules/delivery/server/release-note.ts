import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Viewer } from "@amax/auth";
import { unsuccessfulDeployment } from "../contracts";
import { getRelease, read, type ReleaseRef } from "./queries";
import { clockOf } from "./clock";
import { categoryLabel, dayLabel, releaseDay } from "./release-status";
import { categoriesOf, zoneOf } from "./release-tracking";

// 158: a release note for PROD or UAT, filled from the release. One reading for the page's control, the
// get_release_note tool and the download route, so all three give the same answer (AGENTS.md rule 3).

export const NOTE_ENVS = ["prod", "uat"] as const;
export const NoteEnv = z.enum(NOTE_ENVS);
export type NoteEnv = z.infer<typeof NoteEnv>;
export const NOTE_LABEL: Record<NoteEnv, string> = { prod: "PROD", uat: "UAT" };
const NOTE_TITLE: Record<NoteEnv, string> = { prod: "Production Release Note", uat: "UAT Release Note" };

type Release = NonNullable<Awaited<ReturnType<typeof getRelease>>>;
type Deployment = Pick<Release["history"][number], "environment" | "status" | "at" | "voidedAt" | "recordedBy">;
type Env = { name: string; isProd: boolean };

/** The live deployments a note lists, newest first: to the environments that complete its category (release tracking's rule). */
export function noteDeployments<D extends Deployment>(history: D[], envs: Env[], env: NoteEnv): D[] {
  const serves = new Set(envs.filter((e) => categoriesOf(e.name, e.isProd).includes(env)).map((e) => e.name));
  return history.filter((d) => !d.voidedAt && !unsuccessfulDeployment(d.status) && serves.has(d.environment));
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
    const envs: Env[] = (await tx.execute(sql`select name, is_prod from delivery.environment where project_id = ${project.id} order by position`))
      .map((e) => ({ name: e.name as string, isProd: Boolean(e.is_prod) }));
    const [zone, now] = [await zoneOf(tx, project), await clockOf(tx)];
    const releaseZone = r.completedZone ?? zone;
    return { envs, days: { today: releaseDay(zone, now), day: (at: string) => releaseDay(releaseZone, at) } };
  });
type Days = NonNullable<Awaited<ReturnType<typeof noteContext>>>["days"];

/** The template's fields (AC-3). What amax doesn't hold (URLs, issue types, known issues) has no field: it stays blank (B2). */
export function noteFields(viewer: Viewer, r: Release, envs: Env[], env: NoteEnv, days: Days) {
  const deployments = noteDeployments(r.history, envs, env);
  const label = (day: string | null | undefined) => dayLabel(day) ?? "";
  return {
    noteTitle: NOTE_TITLE[env], project: r.projectName, version: r.version, env: NOTE_LABEL[env], preparedBy: viewer.name, preparedOn: label(days.today),
    date: label(env === "prod" ? r.completedDay : deployments[0] && days.day(deployments[0].at)),
    features: r.proposals.filter((p) => p.included).map((p, i) => ({ n: String(i + 1), key: p.key, title: p.title, phase: p.phase.replace(/^./, (c) => c.toUpperCase()) })),
    deployments: deployments.map((d) => ({ environment: d.environment, date: label(days.day(d.at)), by: d.recordedBy })),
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
  return { release, env: NOTE_LABEL[env], offered: reason === null, reason, fields: reason === null ? noteFields(viewer, r, envs, env, days) : null,
    download: reason === null ? releaseNoteHref(r.id, env) : null, filename: noteFilename(r.projectName, r.version, env) };
}
