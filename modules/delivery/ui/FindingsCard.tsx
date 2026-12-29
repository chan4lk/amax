import { PinButton, Since } from "@amax/ui";
import { proposalHref } from "../contracts";
import { findingPin, findingsPin } from "../pins";
import type { Finding, ReviewFindings } from "../server/findings";
import { AskButton } from "./AskButton";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const TITLE = { blocker: "Blocker", major: "Major", minor: "Minor" } as const;

function roundsOf(f: Finding) {
  if (f.firstRound === null || f.lastRound === null) return "—";
  return f.firstRound === f.lastRound ? String(f.lastRound) : `${f.firstRound} to ${f.lastRound}`;
}

function State({ f }: { f: Finding }) {
  if (f.state === "open") return <b>Open</b>;
  if (f.state === "resolved") return <>Resolved{f.resolvedRound !== null && ` in round ${f.resolvedRound}`}</>;
  return <>Closed{f.closedBy && ` by ${f.closedBy}`}{f.closeReason && <small>“{f.closeReason}”</small>}</>;
}

function Ask({ f }: { f: Finding }) {
  if (f.state === "resolved" || f.withdrawn) return null;
  const [word, prompt] = f.state === "open" ? ["Ask to close", `Close finding ${f.ref}. Reason: `] : ["Ask to reopen", `Reopen finding ${f.ref}`];
  return <AskButton label={word} name={`${word} ${f.ref}`} prompt={prompt} pin={findingPin(f)} />;
}

const Row = ({ f, manage }: { f: Finding; manage: boolean }) => (
  <tr className="pinnable">
    <td data-label="Finding"><b>{f.ref}</b><small>{f.text}</small></td>
    <td data-label="Severity"><span className={f.severity === "minor" ? "chip" : "chip bad"}>{TITLE[f.severity]}</span></td>
    <td data-label="State"><State f={f} /></td>
    <td data-label="Rounds">{roundsOf(f)}</td>
    <td data-label="" className="num">{manage && <Ask f={f} />}<PinButton pin={findingPin(f)} /></td>
  </tr>
);

function Empty({ r }: { r: ReviewFindings }) {
  if (r.coveredBy) return <p>Reviewed with <a href={proposalHref(r.coveredBy)}>{r.coveredBy}</a>.</p>;
  if (r.syncedAt) return <p>No findings{r.rounds ? ` in ${plural(r.rounds, "round")}` : ""}.</p>;
  return <p><b>Review not synced.</b> <span className="muted">This isn’t the same as no findings.</span></p>;
}

export function FindingsCard({ r, manage }: { r: ReviewFindings; manage: boolean }) {
  const any = r.findings.length > 0;
  return (
    <section className={`card pinnable gap-below dv-findings${any ? " flush" : ""}`} aria-labelledby="review-findings">
      <div className="card-head">
        <h2 id="review-findings">Review findings</h2><PinButton inline pin={findingsPin(r)} />
        {any && <span className={r.open ? "chip bad" : "chip good"}>{r.open ? `${r.open} open` : "None open"}</span>}
        {any && r.syncedAt && <span className="muted small">{r.rounds ? `${plural(r.rounds, "round")} · ` : ""}synced <Since at={r.syncedAt} /></span>}
      </div>
      {any && r.coveredBy && <p className="dv-findings-note">Reviewed with <a href={proposalHref(r.coveredBy)}>{r.coveredBy}</a>.</p>}
      {any ? (
        <div className="scroll-x"><table className="tbl">
          <caption className="sr">Review findings, open ones first</caption>
          <thead><tr><th>Finding</th><th>Severity</th><th>State</th><th>Rounds</th><th className="num">{manage ? "Ask" : <span className="sr">Pin</span>}</th></tr></thead>
          <tbody>{r.findings.map((f) => <Row key={f.id} f={f} manage={manage} />)}</tbody>
        </table></div>
      ) : <Empty r={r} />}
    </section>
  );
}
