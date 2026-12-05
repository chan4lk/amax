"use client";

import type { OverviewWaiting } from "@amax/core";
import { PinButton } from "@amax/ui";
import { Meta } from "./WaitingGroup";

// 163 AC-4: a nudge, as its own amber card. "Not now" hides it in this browser (116); nothing is written.
export function AlertCard({ i, ask, snooze }: { i: OverviewWaiting; ask: () => void; snooze: () => void }) {
  return (
    <div className="os-alert">
      <span className="os-ico" aria-hidden="true">!</span>
      <div className="os-text"><b>{i.title}</b>{i.detail && <small>{i.detail}</small>}</div>
      <span className="os-actions">
        <button type="button" className="btn sm" title="Ask amax" onClick={ask}>{i.action}</button>
        {i.snoozeDays ? <button type="button" className="btn sm" onClick={snooze}>Not now<span className="sr"> ({i.snoozeDays} days): {i.title}</span></button> : null}
        <PinButton pin={i.pin} inline />
      </span>
    </div>
  );
}

// 163 AC-5: a recently completed release. Its Export is a plain download of its PROD note (a read, 158), never chat.
export function ReleaseRow({ i }: { i: OverviewWaiting }) {
  return (
    <li className="os-row os-rel">
      <span className="os-ok" aria-hidden="true">✓</span>
      <div className="os-text">
        <div className="os-title">{i.title}</div>
        <Meta items={[{ text: i.detail }, { text: `by ${i.raisedBy}`, agent: i.agent }]} />
      </div>
      <span className="os-actions">
        {i.download && <a className="btn sm" href={i.download} download aria-label={`Export PROD release note for ${i.title}`}>Export</a>}
        <PinButton pin={i.pin} inline />
      </span>
    </li>
  );
}
