import { Suspense } from "react";
import { can } from "@amax/auth";
import { listRunningAgents, READ as AGENT_JOBS_READ } from "@amax/agents/server";
import { WORKFLOWS_ADMIN } from "@amax/workflows/server";
import { SchedulerNotice } from "../../components/workflows/SchedulerNotice";
import { readScheduler } from "../../lib/scheduler";
import { Card, EmptyState } from "@amax/ui";
import { ActivityFeed } from "../../components/overview/ActivityFeed";
import { OverviewRefresh } from "../../components/overview/OverviewRefresh";
import { OverviewSkeleton } from "../../components/overview/OverviewSkeleton";
import { Panel } from "../../components/overview/Panels";
import { StatTickets } from "../../components/overview/StatTickets";
import { WaitingTable } from "../../components/overview/WaitingTable";
import { agentActivity, runningAgents, type AgentActivity } from "../../lib/agent-activity";
import { gatherOverview, type OverviewData } from "../../lib/overview";
import { installed } from "../../lib/registry";
import { getDb } from "../../lib/server";
import { pageViewer } from "../../lib/page-viewer";
import "./overview.css";

export const metadata = { title: "Overview" };

const EMPTY: OverviewData = { tickets: [], waiting: [], groups: [], panels: [], ledes: [], failed: [] };
const NO_ACTIVITY: AgentActivity = { items: [], failed: [], readable: false };

type Params = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// 157 AC-1, AC-2: the heading shows at once, the blocks stream in behind a skeleton, and OverviewRefresh keeps them current.
export default function OverviewPage({ searchParams }: Params) {
  return (
    <>
      <h1>Delivery overview</h1>
      <OverviewRefresh />
      <Suspense fallback={<OverviewSkeleton />}><OverviewBody searchParams={searchParams} /></Suspense>
    </>
  );
}

async function OverviewBody({ searchParams }: Params) {
  const viewer = await pageViewer();
  const raw = await searchParams;
  const query = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const admin = viewer ? can(viewer, WORKFLOWS_ADMIN) : false;
  const [activity, data, running, scheduler] = viewer
    ? await Promise.all([agentActivity(viewer, installed), gatherOverview(viewer, query), runningAgents(viewer, AGENT_JOBS_READ, listRunningAgents), admin ? readScheduler(getDb()) : null])
    : [NO_ACTIVITY, EMPTY, [], null];
  const side = data.panels.filter((p) => p.slot === "aside");
  const main = data.panels.filter((p) => p.slot === "main");
  const blank = !activity.readable && !data.tickets.length && !data.panels.length && !data.waiting.length;
  return (
    <>
      <p className="lede">{data.ledes.length ? data.ledes.join(" ") : "Agents keep the records here: hours, proposals, releases and the decisions waiting on you."}</p>
      {data.failed.length > 0 && <div className="card overview-failed" role="status">Couldn&apos;t load {data.failed.join(", ")}. Those blocks are left out rather than shown as zero.</div>}
      <SchedulerNotice status={scheduler} />
      {blank ? (
        <Card>
          <EmptyState icon="home" title="Nothing to show yet" hint="Activity shows here once agents, pipelines or people record work. Until then, open any installed module from the rail." />
        </Card>
      ) : (
        <div className="overview-cols">
          <div className="stack">
            <StatTickets tickets={data.tickets} />
            {main.map((p) => <Panel key={p.key} panel={p} />)}
            {viewer && <WaitingTable items={data.waiting} groups={data.groups} now={Date.now()} viewerId={viewer.userId} />}
            {activity.readable && <ActivityFeed activity={activity} running={running} canOpen={admin} />}
          </div>
          {side.length > 0 && <aside className="stack">{side.map((p) => <Panel key={p.key} panel={p} />)}</aside>}
        </div>
      )}
    </>
  );
}
