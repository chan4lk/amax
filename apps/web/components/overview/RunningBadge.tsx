"use client";

import { useEffect, useRef, useState } from "react";
import { PinButton } from "@amax/ui";
import type { ListedRun } from "../../lib/agent-activity";
import { runHref } from "../../lib/run-link";
import { whenLabel } from "../../lib/cron-label";

export const RUNNING_LISTED = 5;
const KINDS = {
  running: { tone: "agent", heading: "Running now", pin: "Running agents" },
  stalled: { tone: "bad", heading: "Stalled", pin: "Stalled agents" },
} as const;

/**
 * 207 AC-3 to AC-5: how many runs are executing, and how many are stalled, each with its list (title, start, who it acts
 * for). Admins' lists link to the runs. Nothing executing or stalled shows no badge, and a failed read says the count is
 * unavailable (157).
 */
export function RunningBadge({ running, canOpen = false }: { running: ListedRun[] | null; canOpen?: boolean }) {
  if (running === null) return <span className="chip">Running count unavailable</span>;
  if (running.length === 0) return null;
  return (
    <span className="run-badges">
      {(["running", "stalled"] as const).map((kind) => <Count key={kind} kind={kind} runs={running.filter((r) => r.shown === kind)} canOpen={canOpen} />)}
    </span>
  );
}

/**
 * One count and its list, shown on hover or focus. 159 (WCAG 1.4.13): the pointer can move onto the list, and Escape,
 * heard on the whole page, hides it until the pointer or focus leaves. Focus stays where it is, or goes back to the badge
 * from a link in the list, which is about to be hidden. The list counts as showing
 * whenever the badge is hovered or holds focus (the same rule as the CSS).
 */
function Count({ kind, runs, canOpen }: { kind: keyof typeof KINDS; runs: ListedRun[]; canOpen: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current;
      if (e.key !== "Escape" || !el || !(el.matches(":hover") || el.contains(document.activeElement))) return;
      if (el.querySelector(".run-tip")?.contains(document.activeElement)) el.querySelector<HTMLElement>(".chip")?.focus();
      setDismissed(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const leave = () => { const el = ref.current; if (el && !el.matches(":hover") && !el.contains(document.activeElement)) setDismissed(false); };
  if (!runs.length) return null;
  const { tone, heading, pin } = KINDS[kind];
  const tip = `${kind}-runs`;
  const more = runs.length - RUNNING_LISTED;
  const label = <>{runs.length} {kind}<span className="sr"> agent run{runs.length === 1 ? "" : "s"}: see which</span></>;
  return (
    <span ref={ref} className={dismissed ? "run-badge pinnable dismissed" : "run-badge pinnable"} onMouseLeave={() => setTimeout(leave)} onBlur={() => setTimeout(leave)}>
      {canOpen
        ? <a className={`chip ${tone}`} href="/settings/workflows" aria-describedby={tip}>{label}</a>
        : <button type="button" className={`chip ${tone}`} aria-describedby={tip} onClick={() => setDismissed(false)}>{label}</button>}
      <PinButton inline pin={{ label: pin, tool: "list_running_agents", args: { status: kind } }} />
      <span className="run-tip" role="group" aria-label={heading} id={tip}>
        <b>{heading}</b>
        <ul>{runs.slice(0, RUNNING_LISTED).map((r) => (
          <li key={r.id}>{canOpen ? <a href={runHref(r.id)}>{r.title}</a> : r.title} · started {whenLabel(r.startedAt, "UTC")} UTC · for {r.actsForName ?? "amax"}</li>))}</ul>
        {more > 0 && <span>and {more} more</span>}
      </span>
    </span>
  );
}
