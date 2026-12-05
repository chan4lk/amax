import type { ActivityItem } from "@amax/core";
import { can, type Viewer } from "@amax/auth";
import { logError } from "@amax/core/server";

export const AGENT_ACTIVITY_LIMIT = 10;

type Feed = { id: string; title?: string; activity?: (viewer: never, limit: number, opts?: { agentOnly?: boolean }) => Promise<ActivityItem[]> };
type Job = { enabled: boolean; title: string; nextRunAt: string | null; timezone: string | null };
/** 159 AC-7: a job that is on, as the badge lists it. */
export type RunningJob = Pick<Job, "title" | "nextRunAt" | "timezone">;

/** What the Agent activity card shows: the lines, the feeds that failed, and whether the viewer may read any feed. */
export type AgentActivity = { items: ActivityItem[]; failed: string[]; readable: boolean };

// 157 AC-9 (SCRUM-17): only what agents did, newest first. Each module filters in its own read (agentOnly), so a busy
// module's people lines can't push its agent lines out. A feed that fails is named in `failed` and logged, never shown
// as "nothing happened" (008 AC-4). The filter here only guards a module that ignores agentOnly.
export async function agentActivity(viewer: Viewer, modules: readonly Feed[], limit = AGENT_ACTIVITY_LIMIT): Promise<AgentActivity> {
  const feeds = modules.filter((m) => m.activity && can(viewer, `${m.id}:read`));
  const failed: string[] = [];
  const lines = await Promise.all(feeds.map((m) => m.activity!(viewer as never, limit, { agentOnly: true })
    .catch((e: unknown) => { logError(`overview.activity ${m.id}`, e); failed.push(m.title ?? m.id); return []; })));
  const items = lines.flat().filter((i) => i.agent).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  return { items, failed, readable: feeds.length > 0 };
}

// 157 AC-10, AC-11: the "N running" badge counts the agent jobs switched on. A viewer who can't read them gets no
// badge (none); a failed read gives null, which the card shows as unavailable rather than as none running. 159 AC-7: the
// jobs themselves, so the badge's list and its count come from the same read.
export async function runningAgents(viewer: Viewer, permission: string, jobs: (v: Viewer) => Promise<Job[]>): Promise<RunningJob[] | null> {
  if (!can(viewer, permission)) return [];
  try {
    return (await jobs(viewer)).filter((j) => j.enabled).map(({ title, nextRunAt, timezone }) => ({ title, nextRunAt, timezone }));
  } catch (e) {
    logError("overview.agent-jobs", e);
    return null;
  }
}
