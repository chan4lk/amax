import { sql } from "drizzle-orm";
import { createDb, withTenant } from "@amax/db";
import { lumen } from "@amax/testing";

const T = lumen.tenant.id;

export async function reviewedProposal(key: string) {
  const url = Object.assign(new URL(process.env.DATABASE_MIGRATE_URL ?? "postgres://amax:amax@127.0.0.1:5440/amax"), { pathname: `/${process.env.E2E_DB ?? "amax_e2e"}` }).toString();
  const { db, client } = createDb(url, { max: 1, connection: { options: "-c role=amax_app" } as never });
  try {
    await withTenant(db, T, async (tx) => {
      const project = key.split("-")[0];
      await tx.execute(sql`insert into delivery.project (tenant_id, key, name, client, billing, status) values (${T}, ${project}, 'E2E review', 'Internal', 'internal', 'closed') on conflict do nothing`);
      const [p] = await tx.execute(sql`insert into delivery.proposal (tenant_id, project_id, key, title, phase, source, source_ref, review_scope, review_rounds, review_synced_at)
        select ${T}, id, ${key}, 'E2E shared notebooks', 'planned', 'specclaw', 'e2e', 'change', 3, now() from delivery.project where key = ${project} returning id`);
      await tx.execute(sql`insert into delivery.finding (tenant_id, proposal_id, number, fingerprint, severity, body, first_round, last_round, state, resolved_round) values
        (${T}, ${p.id}, 1, 'e2e-1', 'blocker', 'Two people saving at once lose the first edit.', 1, 2, 'resolved', 3), (${T}, ${p.id}, 2, 'e2e-2', 'major', 'A removed person keeps seeing the notebook.', 2, 3, 'open', null)`);
    });
  } finally {
    await client.end();
  }
}
