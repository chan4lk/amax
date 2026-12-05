"use client";

import Link from "next/link";
import { useState } from "react";
import { foldWaiting, OVERVIEW_RELEASES, waitingCount, type OverviewGroupHead, type OverviewWaiting } from "@amax/core";
import { openChat, PinButton } from "@amax/ui";
import { useSnoozed } from "./useSnoozed";
import { DecisionRow, selectable, SummarySection } from "./WaitingGroup";
import { AlertCard, ReleaseRow } from "./SummaryRows";

const SHOWN = 6;

// 068 AC-3: what waits on the viewer, oldest first. Every action opens chat with the record pinned and a prompt filled
// in; chat runs any write after the pending-action confirm (rule 1).
// 163: three sections in one card (Pending decisions, Active alerts, Recently completed releases), a list rather than a
// table, so it never scrolls sideways. Alerts lead in the six (116); releases are apart, at most what Delivery sends.
export function WaitingTable({ items: given, groups = [], now, viewerId }: { items: OverviewWaiting[]; groups?: OverviewGroupHead[]; now: number; viewerId: string }) {
  const { hidden, snooze } = useSnoozed(viewerId);
  // 164 review round 2: folds count after the person's snoozes, so snoozing a named alert brings the next one forward.
  const all = foldWaiting(given.filter((i) => i.group !== "release"), hidden);
  const shown = all.slice(0, SHOWN);
  const pending = shown.filter(selectable);
  const alerts = shown.filter((i) => !selectable(i));
  // Review: both headers count everything waiting in their section, not only what fits in the six.
  const waitingDecisions = all.filter(selectable).length;
  // 164 final pass: a folded "N more" alert counts as the N it stands for.
  const total = all.reduce((n, i) => n + waitingCount(i), 0);
  const activeAlerts = total - waitingDecisions;
  const releases = given.filter((i) => i.group === "release").slice(0, OVERVIEW_RELEASES);
  const head = groups.find((g) => g.group === "release");
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = pending.filter((i) => picked.includes(i.id));
  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  const ask = (rows: OverviewWaiting[], prompt: string) => { for (const r of rows) openChat({ pin: r.pin }); openChat({ prompt }); };
  return (
    <div className="card flush waiting">
      <div className="card-head"><h2>Overall summary</h2></div>
      {!shown.length && !releases.length && <p className="muted empty-line">Nothing is waiting on you.</p>}
      {pending.length > 0 && (
        <SummarySection id="os-decisions" title="Pending decisions" count={waitingDecisions} end={<>
          <label className="os-all"><input type="checkbox" aria-label="Select all decisions and approvals" checked={chosen.length === pending.length} onChange={(e) => setPicked(e.target.checked ? pending.map((i) => i.id) : [])} />Select all</label>
          <button type="button" className="btn primary sm" disabled={!chosen.length} onClick={() => ask(chosen, `Approve these ${chosen.length} items`)}>Approve selected</button>
        </>}>
          <ul className="os-list">{pending.map((i) => <DecisionRow key={i.id} i={i} now={now} picked={picked.includes(i.id)} toggle={(on) => toggle(i.id, on)} ask={() => ask([i], i.prompt)} />)}</ul>
        </SummarySection>
      )}
      {alerts.length > 0 && (
        <SummarySection id="os-alerts" title="Active alerts" count={activeAlerts}>
          <div className="os-alerts">{alerts.map((i) => <AlertCard key={i.id} i={i} ask={() => ask([i], i.prompt)} snooze={() => snooze(i.id, i.snoozeDays ?? 0)} />)}</div>
        </SummarySection>
      )}
      {/* Review round 1: the six are decisions and alerts together, so the note about the rest sits under both. */}
      {all.length > SHOWN && <p className="os-foot os-more">Oldest {SHOWN} of {total} shown. Ask amax for the rest, or open <Link href="/suggestions">Suggestions</Link>.</p>}
      {releases.length > 0 && (
        <SummarySection id="os-releases" title="Recently completed releases" count={releases.length} end={<>
          {head?.href && <Link className="os-viewall" href={head.href}>View all<span className="sr"> completed releases</span></Link>}
          {head && <PinButton pin={head.pin} inline />}
        </>}>
          <ul className="os-list">{releases.map((i) => <ReleaseRow key={i.id} i={i} />)}</ul>
        </SummarySection>
      )}
    </div>
  );
}
