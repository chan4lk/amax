"use client";

import type { ReactNode } from "react";
import type { OverviewWaiting } from "@amax/core";
import { PinButton } from "@amax/ui";

/** 162 AC-5: only decisions and approvals are chosen for "Approve selected"; alerts and releases never are. */
export const selectable = (i: OverviewWaiting) => (i.group === "decision" || i.group === "approval") && !i.snoozeDays;

/**
 * 163 AC-2: how long a decision has waited, and its tone: neutral under 2 days, amber from 2, red from 7. The tone is
 * also said in words for screen readers, never by colour alone.
 */
export function waitBadge(since: string, now: number) {
  const h = Math.max(0, Math.floor((now - new Date(since).getTime()) / 3_600_000));
  // Final review: a date that does not parse shows a dash, never "NaN d".
  if (Number.isNaN(h)) return { text: "–", tone: "", said: ", time unknown" } as const;
  // Review round 1: one day count gives both the number shown and the tone, so they never disagree at a boundary.
  const d = Math.floor(h / 24);
  const text = h < 24 ? `${h} h` : `${d} d`;
  if (d >= 7) return { text, tone: "bad", said: ", overdue" } as const;
  if (d >= 2) return { text, tone: "warn", said: ", waiting long" } as const;
  return { text, tone: "", said: "" } as const;
}

type Head = { id: string; title: string; count: number; end?: ReactNode; children: ReactNode };

/** 163 AC-1: one section of the card, labelled by its heading, with its count; the caller leaves out an empty one. */
export function SummarySection({ id, title, count, end, children }: Head) {
  return (
    <section className="os-sec" aria-labelledby={id}>
      <div className="os-sec-head"><h3 id={id}>{title}</h3><span className="os-count">{count}</span>{end && <div className="os-end">{end}</div>}</div>
      {children}
    </section>
  );
}

/** One metadata line under a title, in order; an agent (or the person it acted for) is marked as elsewhere. */
export const Meta = ({ items }: { items: { text: string | null; agent?: boolean }[] }) => (
  <div className="os-meta">{items.filter((m) => m.text).map((m, n) => <span key={n} className={m.agent ? "agent" : undefined}>{m.text}</span>)}</div>
);

// 163 AC-2, AC-3: a decision or approval. Its action opens chat with the record pinned (rule 1); its pin adds it to chat.
export function DecisionRow({ i, now, picked, toggle, ask }: { i: OverviewWaiting; now: number; picked: boolean; toggle: (on: boolean) => void; ask: () => void }) {
  const w = waitBadge(i.since, now);
  return (
    <li className="os-row">
      <input type="checkbox" aria-label={`Select: ${i.title}`} checked={picked} onChange={(e) => toggle(e.target.checked)} />
      <div className="os-text">
        <div className="os-title">{i.title}{i.group === "approval" && <span className="os-tag">Approval</span>}</div>
        <Meta items={[{ text: i.context }, { text: i.raisedBy, agent: i.agent }, { text: i.detail }]} />
      </div>
      <span className="os-badge"><span className={w.tone ? `chip ${w.tone}` : "chip"}>Waiting <time dateTime={i.since}>{w.text}</time><span className="sr">{w.said}</span></span></span>
      <span className="os-actions">
        <button type="button" className="btn sm" title="Ask amax" onClick={ask}>{i.action}</button>
        <PinButton pin={i.pin} inline />
      </span>
    </li>
  );
}

