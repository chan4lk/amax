import type { PinnedRecord } from "@amax/core";
import type { PinRef } from "@amax/ui";
import { statusLabel } from "./server/release-status";

// Delivery's pins (059), one place for the pages and the read tools: a page pins a record by its id,
// and the tool's `of` gives the label from the record as it is now, in the same words the page used,
// so a chip reads the same before and after chat refreshes it. A renamable name (a version tag, an
// environment, a proposal key) is only ever part of a label.

export const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "–");

type Release = { id: string; projectKey: string; projectName: string; version: string };
type Environment = { id: string; projectKey: string; name: string };
type Proposal = { id: string; key: string; title: string };
type Deployment = { id: string; projectKey: string; version: string; environment: string; at: string };

export const projectPin = (p: { id: string; name: string }): PinRef => ({ label: p.name, tool: "get_project", args: { projectId: p.id } });
/** 081 AC-17: a Proposals metric card, for one project or all active ones. */
export const metricsPin = (label: string, project?: { key: string; name: string }): PinRef =>
  ({ label: project ? `${project.name} ${label.toLowerCase()}` : label, tool: "get_proposal_metrics", args: project ? { projectKey: project.key } : {} });
export const proposalPin = (p: Proposal): PinRef => ({ label: `${p.key} ${p.title}`, tool: "get_proposal", args: { proposalId: p.id } });
/** 210 review round 1: the release page's Known issues card, a view read by list_known_issues. */
export const knownIssuesPin = (r: Release): PinRef => ({ label: `${r.projectName} ${r.version} · known issues`, tool: "list_known_issues", args: { releaseId: r.id } });
export const releasePin = (r: Release): PinRef => ({ label: `${r.projectName} ${r.version}`, tool: "get_release", args: { releaseId: r.id } });
/** 205 review round 2: the "Verified, not in any release" card is the project's list, a view read by list_unattributed_proposals. */
export const unattributedPin = (r: Pick<Release, "projectKey" | "projectName">): PinRef =>
  ({ label: `${r.projectName} · verified, not in any release`, tool: "list_unattributed_proposals", args: { projectKey: r.projectKey } });
type Note = { release: Release & { createdAt?: string | null }; env: string; offered: boolean; download: string | null } | null;
const noteLabel = (n: NonNullable<Note>) => `${n.env} release note · ${n.release.projectName} ${n.release.version}`;
// 159 AC-1, AC-4: a release note answer offers the release's pin, and when the note is offered, its download and the
// note's own pin (review round 1: a refused note offers only the release, as the mock shows).
export function noteOffers(note: Note, input: { env: string }) {
  if (!note) return {};
  const { release, env } = note;
  if (!note.offered || !note.download) return { files: [], pins: [releasePin(release)] };
  const pins = [releasePin(release), { label: noteLabel(note), tool: "get_release_note", args: { releaseId: release.id, env: input.env } }];
  const files = [{ href: note.download, label: `Download ${env} .docx`, name: `Download ${env} .docx release note for ${release.version}` }];
  return { files, pins };
}
export const historyPin = (r: Omit<Release, "projectName">): PinRef => ({ label: `${r.projectKey} ${r.version}`, tool: "get_release_history", args: { releaseId: r.id } });
export const environmentPin = (e: Environment): PinRef => ({ label: `${e.projectKey} ${e.name}`, tool: "get_environment", args: { environmentId: e.id } });
export const deploymentPin = (d: Deployment): PinRef =>
  ({ label: `${d.projectKey} ${d.version} on ${d.environment}, ${day(d.at)}`, tool: "get_deployment", args: { deploymentId: d.id } });

/**
 * Review 081 round 1 (R3): one environment step of a release's track. A step the release reached pins its deployment
 * (the record behind "Deployed, Oct 20"); a step it hasn't reached pins the environment.
 */
export const stagePin = (projectKey: string, version: string, s: { environment: string; environmentId?: string; deploymentId?: string | null; at: string | null }): PinRef | null =>
  s.deploymentId && s.at ? deploymentPin({ id: s.deploymentId, projectKey, version, environment: s.environment, at: s.at })
    : s.environmentId ? environmentPin({ id: s.environmentId, projectKey, name: s.environment }) : null;

/** Review 081 round 1 (R3): one line of a proposal's history, by the proposal and the line's id ("audit:12", "task:…"). */
export const eventPin = (e: { proposalId: string; key: string; line: string; text: string }): PinRef =>
  ({ label: `${e.key} ${e.text}`, tool: "get_proposal_event", args: { proposalId: e.proposalId, line: e.line } });

type Finding = { id: string; ref: string; severity: string };
export const findingPin = (f: Pick<Finding, "id" | "ref" | "severity">): PinRef => ({ label: `${f.ref} ${f.severity} finding`, tool: "get_finding", args: { findingId: f.id } });
export const findingsPin = (r: { proposalId: string; key: string }): PinRef => ({ label: `${r.key} review findings`, tool: "list_findings", args: { proposalId: r.proposalId } });

type Push = { id: string; projectKey: string; sha: string; outcome: string; at: string };
export const repoSyncPin = (p: { id: string; key: string }): PinRef => ({ label: `${p.key} repo sync`, tool: "get_repo_sync", args: { projectId: p.id } });
/** 081 amendment 11 (AC-99): one task of a proposal, by its id. */
export const taskPin = (t: { id: string; ref: string; title: string; proposalKey: string }): PinRef => ({ label: `${t.proposalKey} ${t.ref} ${t.title}`, tool: "get_proposal_task", args: { taskId: t.id } });
export const pushPin = (p: Push): PinRef => ({ label: `${p.projectKey} push ${p.sha.slice(0, 7)} ${p.outcome}, ${day(p.at)}`, tool: "get_sync_push", args: { pushId: p.id } });

// The record a read tool's result is, for its pin: its id, label now and, where the name it was once
// pinned by can be reused, when it was made. Null when the read found nothing.
const pinned = <R extends { id: string; createdAt?: string | null }>(pin: (r: R) => PinRef) => (r: R | null | undefined): PinnedRecord | null =>
  r ? { id: r.id, label: pin(r).label, createdAt: r.createdAt ?? null } : null;

export const statusChangePin = (c: { id: string; projectKey: string; version: string; to: string }): PinRef =>
  ({ label: `${c.projectKey} ${c.version} → ${statusLabel(c.to)}`, tool: "get_release_status_change", args: { changeId: c.id } });

export const pinOf = {
  project: (r: { project: { id: string; name: string } } | null) => pinned(projectPin)(r?.project),
  proposal: pinned(proposalPin),
  task: pinned(taskPin),
  finding: pinned(findingPin),
  release: pinned(releasePin),
  note: (n: Note) => (n ? { id: n.release.id, label: noteLabel(n), createdAt: n.release.createdAt ?? null } : null),
  history: pinned(historyPin),
  environment: pinned(environmentPin),
  deployment: pinned(deploymentPin),
  push: pinned(pushPin),
  event: (r: { proposalId: string; key: string; line: string; text: string } | null) => (r ? { id: r.proposalId, label: eventPin(r).label, createdAt: null } : null),
  statusChange: pinned(statusChangePin),
  repoSync: (r: { project: { id: string; key: string } } | null) => pinned(repoSyncPin)(r?.project),
};
