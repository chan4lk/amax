import { notFound } from "next/navigation";
import { can, canSee, canSeePricing } from "@amax/auth";
import { listStalledJobs } from "@amax/core/server";
import { withTenant } from "@amax/db";
import { PRICE_HIDDEN } from "@amax/ai/usage-format";
import { getRun, LATEST_RUNS, listRuns, listSchedules, WORKFLOWS_ADMIN } from "@amax/workflows/server";
import { Ticket as PlainTicket } from "@amax/ui";
import { PinnedTicket as Ticket } from "../../../../components/settings/PinnedTicket";
import { RunsCard } from "../../../../components/workflows/RunsCard";
import { SchedulerNotice } from "../../../../components/workflows/SchedulerNotice";
import { SchedulesCard } from "../../../../components/workflows/SchedulesCard";
import { StalledJobsCard } from "../../../../components/workflows/StalledJobsCard";
import { readScheduler } from "../../../../lib/scheduler";
import { getDb, workflowsRegistry } from "../../../../lib/server";
import { pageViewer } from "../../../../lib/page-viewer";
import "../settings.css";

export const metadata = { title: "Workflows" };
export const dynamic = "force-dynamic";

const pin = (label: string, tool: string, args: Record<string, unknown> = {}) => ({ label, tool, args });
const ownerOf = (actsFor: string | null) => (actsFor?.startsWith("user:") ? actsFor.slice(5) : null);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function WorkflowsSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await pageViewer();
  if (!viewer || !can(viewer, WORKFLOWS_ADMIN)) notFound();
  const db = getDb()!;
  const registry = workflowsRegistry();
  const { run: wanted } = await searchParams;
  const see = (cls: Parameters<typeof canSee>[1], actsFor: string | null) => canSee(viewer, cls, { ownerUserId: ownerOf(actsFor) });
  const [schedules, runs, stalledJobs, scheduler, linked] = await Promise.all([
    listSchedules(db, registry, viewer.tenantId),
    listRuns(db, registry, viewer.tenantId, see, { screen: true }),
    withTenant(db, viewer.tenantId, (tx) => listStalledJobs(tx)),
    readScheduler(db),
    typeof wanted === "string" && UUID.test(wanted) ? getRun(db, registry, viewer.tenantId, wanted, see) : null,
  ]);
  const active = runs.filter((r) => ["queued", "running", "waiting"].includes(r.shown));
  const waiting = runs.filter((r) => r.shown === "waiting" && r.status === "waiting").length;
  const stalled = runs.filter((r) => r.shown === "stalled").length;
  // 207: a link from the Overview to a run older than the list still finds its row.
  const listed = linked && !runs.some((r) => r.id === linked.id) ? [...runs, linked] : runs;
  const failed = runs.filter((r) => r.status === "failed").length;
  // The screen also lists older executing runs; the cost covers the latest ones only, as its pin does.
  const latest = [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, LATEST_RUNS);
  const cost = latest.reduce((sum, r) => sum + r.costUsd, 0);
  const priced = canSeePricing(viewer);
  return (
    <>
      <nav className="crumb" aria-label="Breadcrumb"><a href="/settings">Settings</a><span>/</span>Workflows</nav>
      <div className="row head">
        <div>
          <h1>Scheduler and runs</h1>
          <p className="lede">
            {schedules.filter((s) => s.enabled).length} of {schedules.length} recurring job{schedules.length === 1 ? " is" : "s are"} on. {active.length} run{active.length === 1 ? " is" : "s are"} in progress
            {waiting ? `, ${waiting} waiting for a person` : ""}{stalled ? `, and ${stalled} ${stalled === 1 ? "is" : "are"} stalled` : ""}. Waiting runs use no compute until they are woken. Changes happen in chat. Pin anything, then ask.
          </p>
        </div>
      </div>
      <SchedulerNotice status={scheduler} />
      <div className="tickets four">
        <Ticket pin={pin("Recurring jobs on", "list_schedules")} tone="info" label="Recurring jobs on" value={`${schedules.filter((s) => s.enabled).length} of ${schedules.length}`} note="Times are in each entity's zone" />
        <Ticket pin={pin("Runs in progress", "list_workflow_runs", { status: ["queued", "running", "waiting"], withinLatest: true })} tone="good" label="Runs in progress" value={String(active.length)} note={`${waiting} waiting for a person`} />
        <Ticket pin={pin("Failed runs", "list_workflow_runs", { status: "failed", withinLatest: true })} tone={failed ? "problem" : "good"} label="Failed runs" value={String(failed)} note={failed ? "Retry re-runs only the failed step" : "None in the latest runs"} />
        {priced
          ? <Ticket pin={pin("Model and API cost", "list_workflow_runs")} tone="attention" label="Model and API cost" value={`$${cost.toFixed(2)}`} note={`Across the latest ${latest.length} run${latest.length === 1 ? "" : "s"}`} />
          : <div data-pricing-hidden=""><PlainTicket tone="attention" label="Model and API cost" value="Hidden" note={PRICE_HIDDEN} /></div>}
      </div>
      <SchedulesCard schedules={schedules} />
      <RunsCard runs={listed} priced={priced} />
      <StalledJobsCard {...stalledJobs} />
    </>
  );
}
