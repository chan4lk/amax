import { sql } from "drizzle-orm";
import { contextForViewer, installAuthorizer, setGrants, viewerForUser } from "@amax/auth";
import { configureRuntime } from "@amax/core/server";
import { createDb, withTenant } from "@amax/db";
import { lumen } from "@amax/testing";
import { createProposal, createRelease, recordDeployment } from "../../../../modules/delivery/server/services";
import { updateProposal } from "../../../../modules/delivery/server/lifecycle";

const T = lumen.tenant.id;

// 158, 162: a completed release of CON, made the way chat makes one: created for Prod, then deployed to UAT and Prod.
// 205: with loose, also a verified CON proposal in no release; its key is returned.
// 206: with fix, also a verified CON proposal in the release, made a fix the way chat does (update_proposal).
export async function completedRelease(version: string, loose?: string, fix?: string) {
  const url = Object.assign(new URL(process.env.DATABASE_MIGRATE_URL ?? "postgres://amax:amax@127.0.0.1:5440/amax"), { pathname: `/${process.env.E2E_DB ?? "amax_e2e"}` }).toString();
  const { db, client } = createDb(url, { max: 1, connection: { options: "-c role=amax_app" } as never });
  try {
    configureRuntime({ db, auditKey: "e2e-audit-key-e2e-audit-key-e2e-audit" });
    setGrants([{ grants: { PM: ["delivery:read", "delivery:release:create", "delivery:deployment:record", "delivery:proposal:create"] } }]);
    installAuthorizer();
    const [pm] = await withTenant(db, T, (tx) => tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`));
    const ctx = () => withTenant(db, T, (tx) => viewerForUser(tx, T, pm.id as string)).then((v) => contextForViewer(v!, "ui"));
    const fixed = fix ? (await createProposal(await ctx(), { projectKey: "CON", title: fix })).key : null;
    if (fixed) {
      await updateProposal(await ctx(), { key: fixed, type: "fix" });
      await withTenant(db, T, (tx) => tx.execute(sql`update delivery.proposal set phase = 'verified' where key = ${fixed}`));
    }
    await createRelease(await ctx(), { projectKey: "CON", version, name: "E2E note", category: "prod", startDate: "2026-10-01", targetDate: "2099-12-31", proposalKeys: fixed ? [fixed] : undefined });
    for (const environment of ["UAT", "Prod"]) await recordDeployment(await ctx(), { projectKey: "CON", version, environment });
    if (!loose) return null;
    const p = await createProposal(await ctx(), { projectKey: "CON", title: loose });
    await withTenant(db, T, (tx) => tx.execute(sql`update delivery.proposal set phase = 'verified' where key = ${p.key}`));
    return p.key;
  } finally {
    await client.end();
  }
}
