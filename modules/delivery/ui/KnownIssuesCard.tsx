import { PinButton, type PinRef } from "@amax/ui";
import { findingPin } from "../pins";
import type { KnownIssue, KnownIssues } from "../server/known-issues";
import { prLabel } from "../server/pull-request";
import { AskButton } from "./AskButton";

const TITLE = { blocker: "Blocker", major: "Major" } as const;

function Ask({ i }: { i: KnownIssue }) {
  const label = i.wording ? "Ask to change wording" : "Ask to word it";
  return <AskButton label={label} name={`${label}: ${i.ref}`} prompt={`Word known issue ${i.ref} for release notes as "`} pin={findingPin(i)} />;
}

const Row = ({ i, manage }: { i: KnownIssue; manage: boolean }) => (
  <tr className="pinnable">
    <td data-label="Finding"><b>{i.ref}</b><small>{i.text}</small>{i.from && <small className="muted">Carried from {i.from}</small>}</td>
    <td data-label="Severity"><span className="chip bad">{TITLE[i.severity]}</span></td>
    <td data-label="In the note">{i.line}<small className="muted">{i.wording ? "Customer wording" : "Neutral line, no wording yet"} · {i.proposalKey} · {prLabel(i.pr)}</small></td>
    <td data-label="" className="num">{manage && <Ask i={i} />}<PinButton pin={findingPin(i)} /></td>
  </tr>
);

function Issues({ caption, list, manage }: { caption: string; list: KnownIssue[]; manage: boolean }) {
  return (
    <div className="scroll-x"><table className="tbl">
      <caption className="sr">{caption}</caption>
      <thead><tr><th>Finding</th><th>Severity</th><th>In the note</th><th className="num">{manage ? "Ask" : <span className="sr">Pin</span>}</th></tr></thead>
      <tbody>{list.map((i) => <Row key={i.id} i={i} manage={manage} />)}</tbody>
    </table></div>
  );
}

export function KnownIssuesCard({ issues, manage, pin }: { issues: KnownIssues; manage: boolean; pin: PinRef }) {
  const { known, fixed, unavailable } = issues;
  const unworded = [...known, ...fixed].filter((i) => !i.wording).length;
  return (
    <section className={`card pinnable gap-below dv-findings${known.length ? " flush" : ""}`} aria-labelledby="known-issues">
      <div className="card-head">
        <h2 id="known-issues">Known issues</h2><PinButton inline pin={pin} />
        {known.length > 0 && <span className="chip bad">{known.length}</span>}
        {unworded > 0 && <span className="chip">{unworded} need{unworded === 1 ? "s" : ""} wording</span>}
      </div>
      {known.length > 0 && <Issues caption="Known issues the release note lists" list={known} manage={manage} />}
      {!known.length && !unavailable.length && <p>No known blocker or major issues.</p>}
      {unavailable.length > 0 && <p className="dv-findings-note">Review findings not available for: {unavailable.join(", ")}.</p>}
      {fixed.length > 0 && <>
        <p className="dv-findings-note"><b>Found and fixed before release</b> <span className="muted">(in the UAT note)</span></p>
        <Issues caption="Found and fixed before release, in the UAT note" list={fixed} manage={manage} />
      </>}
    </section>
  );
}
