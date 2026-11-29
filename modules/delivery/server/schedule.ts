import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { withdrawnIn } from "./readiness";

export type ProjectSchedule = { id: string; key: string; goLiveDate: string | null; sprintStart: string | null; sprintDone: number; tasksLeft: number };

export async function listProjectSchedules(tx: Tx, projectIds: string[]): Promise<ProjectSchedule[]> {
  if (!projectIds.length) return [];
  const rows = await tx.execute(sql`select pr.id, pr.key, pr.go_live_date::text as go_live, pr.sprint_start::text as sprint_start, pr.sprint_done,
      coalesce((select sum(greatest(p.tasks_total - p.tasks_done, 0)) from delivery.proposal p where p.project_id = pr.id and p.phase <> 'released' and not ${withdrawnIn("p")}), 0) as left
    from delivery.project pr where pr.status = 'active' and pr.id in (${sql.join(projectIds.map((id) => sql`${id}::uuid`), sql`, `)})`);
  return rows.map((r) => ({ id: r.id as string, key: r.key as string, goLiveDate: (r.go_live as string | null) ?? null, sprintStart: (r.sprint_start as string | null) ?? null, sprintDone: Number(r.sprint_done ?? 0), tasksLeft: Number(r.left) }));
}
