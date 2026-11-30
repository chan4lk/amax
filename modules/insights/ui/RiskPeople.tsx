import type { InsightRef } from "../contracts";
import { meter, RiskLine } from "./RiskLine";
import { shortDay } from "../server/days";
import { num } from "./parts";

type Away = { name: string; days: number };
const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("");

function Badges({ people, away, fallback }: { people: Away[]; away: number; fallback: string }) {
  const shown = people.slice(0, 2), more = Math.max(away - shown.length, 0);
  if (!shown.length) return <span className="away-none">{fallback}</span>;
  return (
    <span className="away">{shown.map((x, i) => (
      <span key={i} className={i === 0 ? "away-p top" : "away-p"}>
        <i aria-hidden="true">{initials(x.name)}</i>
        <span><b>{x.name}</b><small>{x.days} day{x.days === 1 ? "" : "s"}{i === 0 && away > 1 ? " · biggest effect" : ""}</small></span>
      </span>))}
      {more > 0 && <span className="away-more">+{more} more</span>}
    </span>
  );
}

export function RiskPeople({ rows }: { rows: InsightRef[] }) {
  return (
    <div className="stories">{[...rows].sort((a, b) => num(b.data.percent) - num(a.data.percent)).map((r) => {
      const pct = num(r.data.percent), win = num(r.data.windowDays) || 90, people = Array.isArray(r.data.people) ? (r.data.people as Away[]) : [];
      const span = r.data.until ? `before its go-live on ${shortDay(String(r.data.until))}` : `in the next ${win} days`;
      const ask = `Who else is away from ${r.title} ${span}, and how much does each person affect it? Short and friendly, like a colleague.`;
      return <RiskLine key={r.id} r={r} tone={meter(pct)} big={pct} label="of the plan at risk" button="See more" prompt={ask} sub={`${String(r.data.due ?? "")}${r.data.stale ? " · not refreshed" : ""}`}
        mid={<><span className="away-k">Away · {r.data.until ? `until go-live ${shortDay(String(r.data.until))}` : `next ${win} days`}</span><Badges people={people} away={num(r.data.away)} fallback={r.body} />
          <span className="graph" aria-hidden="true"><span className="g-track"><i className="g-ok" style={{ width: `${100 - pct}%` }} /><i className="g-miss" style={{ left: `${100 - pct}%`, width: `${pct}%` }} /></span></span></>} />;
    })}</div>
  );
}
