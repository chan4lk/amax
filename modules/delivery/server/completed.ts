import { sql } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import { OVERVIEW_RELEASES, type OverviewWaiting } from "@amax/core";
import { day, releasePin } from "../pins";
import { read } from "./queries";
import { namesFor } from "./who";
import { noteRefusal, releaseNoteHref } from "./release-note";

export type CompletedRelease = { id: string; projectKey: string; projectName: string; version: string; day: string; by: string; agent: boolean; download: string | null };

/**
 * 162 AC-3: the releases most recently completed on active projects, newest first (the completed day, then the moment
 * it completed). `by` is whoever recorded the completing deployment, a person or an agent acting for one. AC-4:
 * `download` is the PROD release note when 158's rule offers it (a completed Prod release), else null. The Overview's
 * group and its pin (`list_recent_releases`) both read this, so the pin shows the rows the card shows (review round 1).
 */
export const recentlyCompleted = (v: Viewer) =>
  read(v, async (tx) => {
    const rows = await tx.execute(sql`select r.id, r.version, r.category, r.completed_day::text as day, p.key as project_key, p.name as project_name, d.recorded_by
      from delivery.release r join delivery.project p on p.id = r.project_id left join delivery.deployment d on d.id = r.completing_deployment_id
      where r.status = 'completed' and p.status = 'active' order by r.completed_day desc, r.completed_at desc, r.id limit ${OVERVIEW_RELEASES}`);
    const named = await namesFor(tx, rows.map((r) => (r.recorded_by as string | null) ?? ""));
    return rows.map((r): CompletedRelease => {
      const recorded = (r.recorded_by as string | null) ?? null;
      const offered = noteRefusal({ status: "completed", category: (r.category as string | null) ?? null, history: [] }, [], "prod") === null;
      return { id: r.id as string, projectKey: r.project_key as string, projectName: r.project_name as string, version: r.version as string, day: r.day as string,
        by: recorded ? named(recorded).replace(/^agent:/, "") : "Delivery", agent: Boolean(recorded?.startsWith("agent:")),
        download: offered ? releaseNoteHref(r.id as string, "prod") : null };
    });
  });

/** 162 AC-3, AC-4: a completed release as a row of the Overall summary; its Export is the PROD note's download (a read). */
export const completedRow = (r: CompletedRelease): OverviewWaiting => ({
  id: `delivery:completed:${r.id}`, group: "release", title: `${r.projectName} ${r.version}`, detail: `Completed ${day(r.day)}`, context: r.projectName,
  raisedBy: r.by, agent: r.agent, since: r.day, action: "Export", prompt: `Export the PROD release note for ${r.projectName} ${r.version}`,
  pin: releasePin(r), ...(r.download ? { download: r.download } : {}),
});
