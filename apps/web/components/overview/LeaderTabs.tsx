"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { OverviewLeader } from "@amax/core";
import { PinButton } from "@amax/ui";

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2);

function Leader({ leader }: { leader: OverviewLeader }) {
  const p = leader.person;
  if (!p || leader.failed) return <div className="person"><div><small>Top contributor this month</small><b className="leader-empty">{leader.failed ? "Couldn't load" : leader.empty}</b></div></div>;
  return (
    <div className="person pinnable"><span className="av lg" aria-hidden="true">{initials(p.name)}</span>
      <div><small>Top contributor this month</small><b>{p.name}</b><small>{p.note}</small></div><PinButton pin={leader.pin} /></div>
  );
}

/**
 * 160 AC-1: the card's top contributor, one tab per ranking (Shipped, Time), in the WAI-ARIA tabs pattern: only the
 * selected tab is in the Tab order, and the arrows (wrapping), Home and End move to a tab and select it. A single ranking
 * shows without a tab list (AC-6). Choosing a tab changes only the view.
 */
export function LeaderTabs({ leaders }: { leaders: OverviewLeader[] }) {
  const id = useId();
  const [at, setAt] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  if (leaders.length === 1) return <Leader leader={leaders[0]} />;
  const onKey = (e: KeyboardEvent) => {
    const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: leaders.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const i = (to + leaders.length) % leaders.length;
    setAt(i);
    tabs.current[i]?.focus();
  };
  return (
    <>
      <div className="seg leader-tabs" role="tablist" aria-label="Top contributor by" onKeyDown={onKey}>
        {leaders.map((l, i) => (
          <button key={l.tab} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel`}
            aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{l.tab}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${at}`} tabIndex={leaders[at].person && !leaders[at].failed ? undefined : 0}><Leader leader={leaders[at]} /></div>
    </>
  );
}
