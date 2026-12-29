import { sql } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import type { Tx } from "@amax/db";
import { liveDeployment } from "./deployment-status";
import { refOf } from "./findings";
import { read } from "./queries";
import { withdrawnIn } from "./readiness";
import { categoriesOf } from "./release-tracking";

export type KnownIssue = {
  id: string; ref: string; severity: "blocker" | "major"; text: string; wording: string | null; line: string;
  proposalId: string; proposalKey: string; title: string; pr: string | null; from: string | null;
};
export type KnownIssues = { known: KnownIssue[]; fixed: KnownIssue[]; unavailable: string[] };

export const neutralLine = (severity: string, title: string) => `A ${severity} issue in ${title}`;
const customerLine = (f: { severity: string; wording: string | null }, title: string) => f.wording ?? neutralLine(f.severity, title);

const issueOf = (r: Record<string, unknown>): KnownIssue => ({
  id: r.id as string, ref: refOf(r.key as string, r.number), severity: r.severity as KnownIssue["severity"], text: r.body as string, wording: (r.wording as string | null) ?? null,
  line: customerLine({ severity: r.severity as string, wording: (r.wording as string | null) ?? null }, r.title as string),
  proposalId: r.pid as string, proposalKey: r.key as string, title: r.title as string, pr: (r.pr as string | null) ?? null, from: r.here ? null : (r.version as string),
});

const EARLIER = (releaseId: string) => sql`
  select w.id, d.status, d.voided_at as "voidedAt", e.name, e.is_prod as "isProd" from delivery.release r
  join delivery.release w on w.project_id = r.project_id and w.created_at < r.created_at
  join delivery.deployment d on d.release_id = w.id join delivery.environment e on e.id = d.environment_id where r.id = ${releaseId}`;
const reachedUatOrProd = (d: Record<string, unknown>) => liveDeployment(d as { status: string; voidedAt: Date | null }) && categoriesOf(String(d.name), Boolean(d.isProd)).some((c) => c !== "dev");
const COVER = sql`join delivery.project j on j.id = p.project_id
  left join delivery.proposal c on p.review_scope = 'covered-by' and c.project_id = p.project_id and c.key = j.key || '-' || substring(p.review_covered_by from '^[0-9]+')`;

const FINDINGS = (releaseId: string, carried: string[]) => sql`
  with w as (select w.id, w.version, w.created_at, w.id = r.id as here from delivery.release r
      join delivery.release w on w.project_id = r.project_id and (w.id = r.id or w.id = any(${`{${carried.join(",")}}`}::uuid[])) where r.id = ${releaseId}),
    own as (select p.id, w.here, w.version, w.created_at from delivery.proposal p join w on p.release_id = w.id where not ${withdrawnIn("p")}),
    covers as (select distinct on (c.id) c.id, w.here, w.version, w.created_at from delivery.proposal p join w on p.release_id = w.id ${COVER}
      where not ${withdrawnIn("p")} and c.id is not null and c.id not in (select id from own) order by c.id, w.here desc, w.created_at desc),
    x as (select * from own union all select * from covers)
  select f.id, f.number, f.severity, f.state, f.body, f.wording, p.id as pid, p.key, p.title, p.meta->>'pr' as pr, x.here, x.version
  from x join delivery.proposal p on p.id = x.id join delivery.finding f on f.proposal_id = p.id and f.severity in ('blocker', 'major')
  where f.state = 'open' or (f.state = 'resolved' and x.here)
  order by x.here desc, x.created_at desc, array_position(array['blocker', 'major'], f.severity), p.key, f.number`;

const UNSYNCED = (releaseId: string) => sql`
  select p.key from delivery.proposal p ${COVER}
  where p.release_id = ${releaseId} and not ${withdrawnIn("p")}
    and (p.source is distinct from 'specclaw' or (case when p.review_scope = 'covered-by' then c.review_synced_at else p.review_synced_at end) is null)
  order by p.key`;

export async function knownIssuesOf(tx: Tx, releaseId: string): Promise<KnownIssues> {
  const carried = [...new Set((await tx.execute(EARLIER(releaseId))).filter(reachedUatOrProd).map((d) => d.id as string))];
  const rows = await tx.execute(FINDINGS(releaseId, carried));
  const unsynced = await tx.execute(UNSYNCED(releaseId));
  return { known: rows.filter((r) => r.state === "open").map(issueOf), fixed: rows.filter((r) => r.state === "resolved").map(issueOf), unavailable: unsynced.map((r) => r.key as string) };
}

export const printedCover = async (tx: Tx, proposalId: string) =>
  (await tx.execute(sql`select 1 from delivery.proposal p ${COVER} where c.id = ${proposalId} and p.release_id is not null and not ${withdrawnIn("p")} limit 1`)).length > 0;

export const listKnownIssues = (v: Viewer, releaseId: string) =>
  read(v, async (tx) => {
    const [r] = await tx.execute(sql`select r.version, p.key from delivery.release r join delivery.project p on p.id = r.project_id where r.id = ${releaseId}`);
    return r ? { releaseId, projectKey: r.key as string, version: r.version as string, ...(await knownIssuesOf(tx, releaseId)) } : null;
  });
