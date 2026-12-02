import type { InsightRef } from "../contracts";
import { RiskLine } from "./RiskLine";
import { num } from "./parts";

const askFor = (title: string) => `Tell me how ${title} is going commercially so far, like a colleague would, in words only: no numbers, amounts or percentages. What is going well, what is still to send, and what should we do next?`;

export function RiskCommercial({ rows }: { rows: InsightRef[] }) {
  return (
    <div className="stories">{[...rows].sort((a, b) => num(a.data.percent) - num(b.data.percent)).map((r) => {
      const invoiced = num(r.data.invoiced);
      return <RiskLine key={r.id} r={r} tone="var(--violet)" big={invoiced} label="invoiced" button="Ask amax" prompt={askFor(r.title)} sub={`${String(r.data.kind ?? "")}${r.data.stale ? " · not refreshed" : ""}`}
        mid={<><span className="story-say">{r.body}</span><span className="graph" aria-hidden="true"><span className="g-track"><i className="g-ok" style={{ width: `${invoiced}%` }} /><b className="g-flag" /></span></span></>} />;
    })}</div>
  );
}
