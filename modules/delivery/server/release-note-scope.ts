import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { read } from "./queries";
import { withdrawnIn } from "./readiness";

// 205 (PRD v1.1 FR-01): what a note can say about where its records came from. Read in the note's own transaction.

export type Unattributed = { id: string; key: string; title: string };
export type SyncState = { synced: boolean; lastSyncAt: string | null };

/** AC-2: the project's verified proposals that sit in no release. Listed beside the note, never in it. */
export const unattributedOf = async (tx: Tx, projectId: unknown): Promise<Unattributed[]> =>
  (await tx.execute(sql`select id, key, title from delivery.proposal where project_id = ${projectId} and release_id is null and phase = 'verified'
    and not ${withdrawnIn("delivery.proposal")} order by key`)).map((p) => ({ id: p.id as string, key: p.key as string, title: p.title as string }));

/** Review round 2: the same list for a project by its key, the read behind the card's pin (a view). Null when the project isn't readable. */
export const listUnattributed = (v: Viewer, projectKey: string) =>
  read(v, async (tx) => {
    const [p] = await tx.execute(sql`select id, key, name from delivery.project where key = ${projectKey}`);
    return p ? { projectKey: p.key as string, projectName: p.name as string, proposals: await unattributedOf(tx, p.id) } : null;
  });

/**
 * AC-3, AC-4: a project is synced once a sync has written to it: an applied push, or a proposal a sync wrote (a sync
 * time or a synced commit). A linked repo that never synced isn't. The latest sync is the later of the last applied
 * push and the last time a sync wrote or confirmed a proposal (synced_at, review round 1); null when no sync time was
 * recorded (rows synced before synced_at existed).
 */
export async function syncStateOf(tx: Tx, project: Record<string, unknown>): Promise<SyncState> {
  const [s] = await tx.execute(sql`select greatest((select max(at) from delivery.sync_push where project_id = ${project.id} and outcome = 'applied'),
      (select max(synced_at) from delivery.proposal where project_id = ${project.id})) as at,
    exists (select 1 from delivery.proposal where project_id = ${project.id} and (meta->>'sha' is not null or synced_commit_at is not null)) as wrote`);
  const at = s.at as string | Date | null;
  return { synced: Boolean(s.wrote) || at !== null, lastSyncAt: at ? new Date(at).toISOString() : null };
}

/**
 * AC-4: synced, deployed, and the latest sync is before the release's latest live deployment. A synced project whose
 * sync time is unknown counts as stale (fail closed, review round 1): nothing shows it is up to date.
 */
export const staleSync = (sync: SyncState, latestDeployment: string | undefined) =>
  Boolean(sync.synced && latestDeployment && (!sync.lastSyncAt || sync.lastSyncAt < latestDeployment));

/** The sync time as people read it, in the project's zone. */
export const syncTimeLabel = (zone: string, at: string | null) =>
  at ? new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: zone }) : "at an unknown time";
