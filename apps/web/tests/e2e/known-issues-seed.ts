import { sql } from "drizzle-orm";
import { contextForViewer, installAuthorizer, setGrants, viewerForUser } from "@amax/auth";
import { configureRuntime } from "@amax/core/server";
import { createDb, withTenant } from "@amax/db";
import { lumen } from "@amax/testing";
import { createRelease, recordDeployment } from "../../../../modules/delivery/server/services";

const T = lumen.tenant.id;
const FINDINGS = [[1, "major", "open", "Export drops rows in src/export/run.ts"], [2, "major", "open", "removeMember() leaves the cache warm"], [3, "blocker", "resolved", "Null deref in notes/save.ts"]] as const;

async function withDb<R>(run: (db: ReturnType<typeof createDb>["db"]) => Promise<R>) {
  const url = Object.assign(new URL(process.env.DATABASE_MIGRATE_URL ?? "postgres://amax:amax@127.0.0.1:5440/amax"), { pathname: `/${process.env.E2E_DB ?? "amax_e2e"}` }).toString();
  const { db, client } = createDb(url, { max: 1, connection: { options: "-c role=amax_app" } as never });
  try {
    return await run(db);
  } finally {
    await client.end();
  }
}

export const shipToUat = (version: string, keys: string[]) => withDb(async (db) => {
  configureRuntime({ db, auditKey: "e2e-audit-key-e2e-audit-key-e2e-audit" });
  setGrants([{ grants: { PM: ["delivery:read", "delivery:release:create", "delivery:deployment:record"] } }]);
  installAuthorizer();
  const [pm] = await withTenant(db, T, (tx) => tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`));
  const ctx = () => withTenant(db, T, (tx) => viewerForUser(tx, T, pm.id as string)).then((v) => contextForViewer(v!, "ui"));
  await createRelease(await ctx(), { projectKey: "KNI", version, name: "E2E known issues", category: "uat", startDate: "2026-10-01", targetDate: "2099-12-31", proposalKeys: keys });
  await recordDeployment(await ctx(), { projectKey: "KNI", version, environment: "UAT" });
});

export const knownIssuesProject = (keys: [string, string]) => withDb((db) => withTenant(db, T, async (tx) => {
  const [maya] = await tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`);
  await tx.execute(sql`insert into delivery.project (tenant_id, key, name, client, billing, status, manager_user_id, manager_name) values (${T}, 'KNI', 'E2E known issues', 'Internal', 'internal', 'active', ${maya.id}, 'Maya Fernando') on conflict do nothing`);
  await tx.execute(sql`insert into delivery.environment (tenant_id, project_id, name, position, is_prod) select ${T}, id, e.name, e.pos, e.name = 'Prod' from delivery.project, (values ('UAT', 1), ('Prod', 2)) as e(name, pos) where key = 'KNI' on conflict do nothing`);
  for (const [i, key] of keys.entries()) {
    const [p] = await tx.execute(sql`insert into delivery.proposal (tenant_id, project_id, key, title, phase, source, source_ref, review_scope, review_rounds, review_synced_at)
      select ${T}, id, ${key}, ${i ? "E2E shared notebooks" : "E2E notebook export"}, 'verified', 'specclaw', 'e2e', 'change', 2, now() from delivery.project where key = 'KNI' returning id`);
    if (i) continue;
    for (const [n, severity, state, body] of FINDINGS) await tx.execute(sql`insert into delivery.finding (tenant_id, proposal_id, number, fingerprint, severity, body, first_round, last_round, state, resolved_round)
      values (${T}, ${p.id}, ${n}, ${`e2e-${n}`}, ${severity}, ${body}, 1, 2, ${state}, ${state === "resolved" ? 2 : null})`);
  }
}));
