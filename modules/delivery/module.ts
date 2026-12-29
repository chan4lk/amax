import { declarePayload, defineModule } from "@amax/core";
import { chatIntents } from "./chat";
import { chatSuggestions, pageLabel } from "./chat-suggestions";
import { pinSuggestions } from "./pin-suggestions";
import { deliveryFixtures } from "./fixtures";
import { mcpTools, search } from "./mcp";
import { listActivity } from "./server/activity";
import { ingestPush } from "./server/ingest";
import { linkIdentity } from "./suggestions";
import { proposalAgent } from "./server/agent";
import { proposalKinds } from "./server/proposal-kinds";
import { EVENTS, PROJECT_HEADER_SLOT, managedProjectIds, type ProposalPhaseChanged, type ProposalRekeyed, type ProposalWithdrawn, type ProposalOwnerChanged, type ReleaseDeployed, type ReleaseStatusChanged, type TaskDone, type TaskReopened, type CommitTime, type ProjectManagerChanged } from "./contracts";
import { ProjectsPage } from "./ui/ProjectsPage";
import { ProjectPage } from "./ui/ProjectPage";
import { ProposalsPage } from "./ui/ProposalsPage";
import { ReleasesPage } from "./ui/ReleasesPage";
import { ReleasePage } from "./ui/ReleasePage";
import { ProjectProposals, ProjectReleases } from "./ui/ProjectLists";
import { ContractSection, RisksSection, TeamSection } from "./ui/ProjectSections";
import { deliveryOverview } from "./server/overview";
import { RELEASE_NOTE_SLOT } from "@amax/core/server";
import { releaseNoteFile } from "./server/release-note-file";
import { projectHeaderSlot } from "./ui/ProjectHeaderSlot";
import { releaseCheck, releaseCheckSchedule } from "./server/release-check";

const READ = ["delivery:read"];

export default defineModule({
  id: "delivery",
  title: "Projects",
  icon: "grid",
  group: "Work",
  order: 10,
  primary: true,
  nav: [{ path: "proposals", title: "Proposals", icon: "doc" }, { path: "releases", title: "Releases", icon: "rocket" }],
  dependsOn: [],
  integratesWith: [],
  provides: { [PROJECT_HEADER_SLOT]: projectHeaderSlot, [RELEASE_NOTE_SLOT]: releaseNoteFile },
  permissions: ["delivery:read", "delivery:project:create", "delivery:proposal:create", "delivery:proposal:move", "delivery:release:create", "delivery:deployment:record", "delivery:proposal:sync", "delivery:task:done", "delivery:identity:link", "delivery:commit-time:manage", "delivery:project:link", "delivery:proposal:push", "delivery:proposal:hours", "delivery:commit-time:release", "delivery:project:manage"],
  grants: {
    Leadership: READ,
    Finance: READ,
    Engineer: [...READ, "delivery:proposal:create@assigned", "delivery:proposal:move@assigned", "delivery:task:done@assigned", "delivery:proposal:push@assigned"],
    PM: [...READ, "delivery:project:create", "delivery:proposal:create", "delivery:proposal:move@managed", "delivery:release:create@managed", "delivery:deployment:record@managed", "delivery:task:done@managed", "delivery:proposal:push@managed", "delivery:project:link@managed", "delivery:project:manage@managed"],
  },
  routes: [
    { path: "", title: "Projects", component: ProjectsPage },
    { path: "p/:key", title: "Project", component: ProjectPage },
    { path: "p/:key/proposals", title: "Proposals", component: ProjectProposals },
    { path: "p/:key/proposals/:phase", title: "Proposals", component: ProjectProposals },
    { path: "p/:key/releases", title: "Releases", component: ProjectReleases },
    { path: "p/:key/risks", title: "Risks and decisions", component: RisksSection },
    // Allocations mounts the real Team section over this one (051); this shows when it's switched off.
    { path: "p/:key/team", title: "Team", component: TeamSection },
    { path: "p/:key/contract", title: "Contract", component: ContractSection },
    { path: "proposals", title: "Proposals", component: ProposalsPage },
    { path: "proposals/:phase", title: "Proposals", component: ProposalsPage },
    { path: "releases", title: "Releases", component: ReleasesPage },
    { path: "releases/:projectKey/:version", title: "Release", component: ReleasePage },
  ],
  mcpTools,
  search: search as never,
  activity: listActivity as never,
  overview: deliveryOverview as never,
  // 008 AC-2: verified pushes close the tasks their commits name.
  inbound: { providers: ["github", "azure-devops"], handle: ingestPush },
  suggestions: [linkIdentity, ...proposalKinds],
  retention: [
    // Delivery evidence is kept seven years, then names are anonymised. A proposal's clock starts
    // when it's released (released_at, cleared again if the release is voided) or after a year with
    // no change, which covers withdrawn and abandoned ones. A project's starts when it's closed: an
    // open project is in use, so its manager stays named.
    { table: "delivery.project", label: "Project managers", subject: ["id", "manager_user_id"], subjectName: ["manager_name"], entity: "legal_entity_id", fields: ["manager_name", "manager_user_id"], class: "personal", period: "P7Y", start: { at: ["closed_at"] }, action: "anonymise" },
    { table: "delivery.proposal", label: "Proposal owners", subject: ["owner_user_id", "withdrawn_by", "project_id"], subjectName: ["owner_name"], fields: ["owner_name", "owner_user_id", "withdrawn_by", "withdraw_reason"], keep: { meta: "sync state the board reads (withdrawn, sha, pr, verdict); emptying it breaks the board and the sync. Personal keys are a 070 follow-up", description: "what the change does, written for the project, the way its title is", review_covered_by: "the change whose review covers this one, by number and name; no person in it" }, class: "personal", period: "P7Y", start: { at: ["released_at"], idle: "P1Y" }, action: "anonymise" },
    { table: "delivery.deployment", label: "Who recorded a deployment", subject: ["recorded_by"], fields: ["recorded_by", "note"], keep: { prior_phases: "the release's phase states before it, no person in them" }, class: "personal", period: "P7Y", start: { at: ["at"] }, action: "anonymise" },
    // The voider's clock starts at the void, which can be years after the deployment (final review).
    { table: "delivery.deployment", label: "Who voided a deployment", subject: ["voided_by"], fields: ["voided_by", "void_reason"], class: "personal", period: "P7Y", start: { at: ["voided_at"] }, action: "anonymise" },
    { table: "delivery.release_status_history", label: "Who changed a release's status", subject: ["changed_by"], fields: ["changed_by"], class: "personal", period: "P7Y", start: { at: ["at"] }, action: "anonymise" },
    // 008: who closed a task (a person, or a credential or Git acting for one), kept with the delivery evidence.
    { table: "delivery.task", label: "Who closed a task", subject: ["done_by"], fields: ["done_by"], class: "personal", period: "P7Y", start: { at: ["done_at"] }, action: "anonymise" },
    { table: "delivery.finding", label: "Who closed a review finding", subject: ["closed_by"], fields: ["closed_by", "close_reason"], keep: { body: "what the review found about the code, not a person" }, class: "personal", period: "P7Y", start: { at: ["closed_at"] }, action: "anonymise" },
    { table: "delivery.commit_time", label: "Who switched commit time on or off", subject: ["set_by"], entity: "legal_entity_id", fields: ["set_by"], class: "personal", period: "P7Y", start: { at: ["updated_at"] }, action: "anonymise" },
    // 062: who pushed a repo's specclaw state, kept with the delivery evidence it changed.
    { table: "delivery.sync_push", label: "Who pushed specclaw changes", subject: ["for_user_id", "actor_id"], fields: ["actor_id", "for_user_id"], keep: { skipped: "the change keys a push left out", reason: "the sync's own refusal text, written by amax" }, class: "personal", period: "P7Y", start: { at: ["at"] }, action: "anonymise" },
    // 104 review rounds 2 to 4: one row per repo draft (whose hours, from which commits, who pushed); the day's commits are
    // in commit_ledger. Kept with the delivery evidence's seven years, then deleted whole.
    // 104 review round 4: a person's day of commits with their times (the day ledger), kept and deleted with the drafts.
    { table: "delivery.commit_ledger", label: "Commits the repo sync counted per day", subject: ["user_id"], fields: ["user_id", "commits"], class: "personal", period: "P7Y", start: { at: ["updated_at"] }, action: "delete" },
    { table: "delivery.commit_day_draft", label: "Hours the repo sync drafted", subject: ["user_id", "drafted_by"], fields: ["user_id", "drafted_by", "commit_ids", "source"], class: "personal", period: "P7Y", start: { at: ["drafted_at"] }, action: "delete" },
    // The Overview feed is recent news, not a record: its lines go after two years.
    { table: "delivery.activity", label: "Agent activity feed", subject: ["for_user_id", "actor_id"], fields: ["actor_id", "for_user_id", "text", "detail"], class: "personal", period: "P2Y", start: { at: ["at"] }, action: "delete" },
  ],
  viewerScopes: async (tx, user) => ({ managedProjects: await managedProjectIds(tx, user.userId) }),
  chatIntents,
  chatSuggestions,
  pinSuggestions,
  pageLabel,
  jobs: [],
  workflows: [releaseCheck],
  schedules: [releaseCheckSchedule],
  // 035: outgoing webhooks send only declared fields (review 058).
  events: {
    emits: Object.values(EVENTS),
    // 081 amendment 2: the Delivery agent suggests from task and phase events, and takes back what no longer fits.
    handles: proposalAgent,
    payloads: {
      [EVENTS.releaseDeployed]: declarePayload<ReleaseDeployed>({ releaseId: "plain", projectId: "plain", version: "plain", environment: "plain", status: "plain", released: "plain" }),
      [EVENTS.releaseStatusChanged]: declarePayload<ReleaseStatusChanged>({ releaseId: "plain", projectId: "plain", projectKey: "plain", managerUserId: "plain", version: "plain", name: "plain", category: "plain", categoryLabel: "plain",
        targetDate: "plain", targetDay: "plain", from: "plain", to: "plain", toLabel: "plain", source: "plain", href: "plain" }),
      [EVENTS.proposalPhaseChanged]: declarePayload<ProposalPhaseChanged>({ proposalId: "plain", key: "plain", projectId: "plain", from: "plain", to: "plain", by: "plain", ownerUserId: "plain" }),
      [EVENTS.proposalRekeyed]: declarePayload<ProposalRekeyed>({ proposalId: "plain", projectId: "plain", from: "plain", to: "plain" }),
      [EVENTS.proposalWithdrawn]: declarePayload<ProposalWithdrawn>({ proposalId: "plain", key: "plain", projectId: "plain", by: "plain", reason: "plain", ownerUserId: "plain", title: "plain" }),
      [EVENTS.taskDone]: declarePayload<TaskDone>({ proposalId: "plain", key: "plain", task: "plain", projectId: "plain", by: "plain", ownerUserId: "plain" }),
      [EVENTS.taskReopened]: declarePayload<TaskReopened>({ proposalId: "plain", key: "plain", task: "plain", projectId: "plain", by: "plain" }),
      [EVENTS.ownerChanged]: declarePayload<ProposalOwnerChanged>({ proposalId: "plain", key: "plain", title: "plain", projectId: "plain", from: "plain", to: "plain", toName: "plain", cleared: "plain", by: "plain" }),
      [EVENTS.projectManagerChanged]: declarePayload<ProjectManagerChanged>({ projectId: "plain", key: "plain", name: "plain", from: "plain", to: "plain", toName: "plain", by: "plain" }),
      [EVENTS.commitTime]: declarePayload<CommitTime>({ userId: "plain", projectId: "plain", projectKey: "plain", proposalKey: "plain", day: "plain", hours: "plain", commit: "plain", commits: "plain", source: "plain", draftId: "plain", trusted: "plain" }),
    },
  },
  // 030: a rollback is urgent for the PMs who manage that project (their data scope).
  notifications: [
    { id: "delivery.release-rolled-back", event: EVENTS.releaseDeployed, when: { status: "rolled-back" }, category: "releases", urgency: "urgent",
      to: [{ role: "PM" }], permission: "delivery:deployment:record", scope: { projectId: "projectId" },
      title: "Release {version} rolled back in {environment}", href: "/delivery/releases" },
    { id: "delivery.release-off-track", event: EVENTS.releaseStatusChanged, when: { to: "overdue" }, category: "releases", urgency: "urgent",
      to: [{ owner: "managerUserId" }], permission: "delivery:release:create", scope: { projectId: "projectId" },
      title: "{name} is now Off track", body: "{categoryLabel} release · target {targetDay} · no successful {categoryLabel} deployment yet", href: "{href}" },
    { id: "delivery.release-failed", event: EVENTS.releaseDeployed, when: { status: "failed" }, category: "releases", urgency: "urgent",
      to: [{ role: "PM" }], permission: "delivery:deployment:record", scope: { projectId: "projectId" },
      title: "Release {version} failed in {environment}", href: "/delivery/releases" },
    // 081 AC-19: a proposal's owner hears when someone else moves or releases it, or finishes one of its tasks.
    { id: "delivery.proposal-phase", event: EVENTS.proposalPhaseChanged, category: "releases", to: [{ owner: "ownerUserId" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "ownerUserId", title: "{key} moved from {from} to {to}", href: "/delivery/proposals/{key}" },
    // 081 AC-27 (FR-18): the project's PMs (who may create its releases) hear a proposal is ready to ship. One notification
    // per person per event (the platform's unique key), so a PM who is also the owner gets one.
    { id: "delivery.proposal-verified", event: EVENTS.proposalPhaseChanged, when: { to: "verified" }, category: "releases", to: [{ role: "PM" }], except: "by",
      permission: "delivery:release:create", scope: { projectId: "projectId" }, title: "{key} is verified and ready for a release", href: "/delivery/proposals/{key}" },
    { id: "delivery.proposal-task-done", event: EVENTS.taskDone, category: "releases", to: [{ owner: "ownerUserId" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "ownerUserId", title: "Task {task} of {key} is done", href: "/delivery/proposals/{key}" },
    // 081 AC-64 to AC-66: a new owner hears the proposal is theirs, and the owner taken off hears who has it now. Never for
    // their own action (an agent's for them included); the platform keeps one notification per person per event.
    { id: "delivery.proposal-owner-new", event: EVENTS.ownerChanged, category: "releases", to: [{ owner: "to" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "to", title: "You now own {key}: {title}", href: "/delivery/proposals/{key}" },
    { id: "delivery.proposal-owner-previous", event: EVENTS.ownerChanged, when: { cleared: false }, category: "releases", to: [{ owner: "from" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "from", title: "{key} has a new owner: {toName}", href: "/delivery/proposals/{key}" },
    { id: "delivery.proposal-owner-cleared", event: EVENTS.ownerChanged, when: { cleared: true }, category: "releases", to: [{ owner: "from" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "from", title: "{key} no longer has an owner", href: "/delivery/proposals/{key}" },
    // 107 AC-1: the new PM hears the project is theirs, never for their own action.
    { id: "delivery.project-manager-new", event: EVENTS.projectManagerChanged, category: "releases", to: [{ owner: "to" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "to", title: "You're now the PM of {key}: {name}", href: "/delivery/p/{key}" },
    // 081 amendment 7 (AC-74): the owner hears someone else withdrew their proposal; its page stays readable.
    { id: "delivery.proposal-withdrawn", event: EVENTS.proposalWithdrawn, category: "releases", to: [{ owner: "ownerUserId" }], except: "by",
      permission: "delivery:read", scope: { projectId: "projectId" }, subject: "ownerUserId", title: "{key} was withdrawn: {reason}", href: "/delivery/proposals/{key}" },
  ],
  fixtures: [deliveryFixtures],
});
