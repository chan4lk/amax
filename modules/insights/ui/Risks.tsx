import { PinButton } from "@amax/ui";
import type { InsightRef } from "../contracts";
import { insightPin, viewPin } from "../pins";
import { RISK_TABS, type RiskTab } from "../server/views";
import { AskButton } from "./AskButton";
import { num, Src } from "./parts";
import { shortDay } from "../server/days";

const TABS: Record<RiskTab, [label: string, column: string]> = { delivery: ["Delivery", "Risk of missing the date"], commercial: ["Commercial", "Risk to the margin"], people: ["People", "Risk to the plan"] };
const DOTS = ["var(--amber)", "var(--violet)", "var(--pink)", "var(--sky)"];
const meter = (n: number) => (n >= 60 ? "var(--coral)" : n >= 25 ? "var(--amber)" : "var(--mint)");
const Trend = ({ t }: { t: unknown }) => (t === "worse" ? <span className="down">↓ worse</span> : t === "better" ? <span className="up">↑ better</span> : <span className="flat">steady</span>);

/** What one project's line needs, worked out once from the stored row. */
function facts(r: InsightRef) {
  const d = r.data, pct = num(d.percent), left = num(d.daysLeft), need = d.needed == null ? null : num(d.needed);
  const reached = need === null ? 0 : Math.min(left / need, 1), missing = need === null ? 1 : Math.max(need - left, 0), gap = Math.ceil(missing), go = shortDay(String(d.goLive));
  const ask = missing > 0
    ? `Give me a short, friendly summary of how ${r.title} is doing for its go-live on ${go}, then a few suggestions of what we can do to get it back on track. Talk like a colleague, and mark each suggestion 🔴 now, 🟠 soon or 🟢 keep an eye on.`
    : `How is ${r.title} doing for its go-live on ${go}? Give me a short, friendly summary and anything worth keeping an eye on, marked 🔴 now, 🟠 soon or 🟢 fine. Talk like a colleague.`;
  return { d, pct, tone: meter(pct), reached, go, ask };
}

/**
 * Delivery: one slim line per project, worst first, so ten or twenty projects still read at a glance. The bar is a progress bar toward
 * the goal flag at its right end: solid is where the work will be on goal day, striped red is what is still missing.
 */
function DeliveryStories({ rows }: { rows: InsightRef[] }) {
  const sorted = [...rows].sort((a, b) => num(b.data.percent) - num(a.data.percent));
  return (
    <div className="stories">{sorted.map((r) => {
      const f = facts(r);
      return (
        <article key={r.id} className="story pinnable" data-risk={r.title} style={{ ["--tone" as string]: f.tone }}>
          <div className="story-open">
            <span className="story-name"><b>{r.title}</b><small>Live {f.go} · <Trend t={f.d.trend} /></small></span>
            <span className="story-mid">
              <span className="story-say">{r.body}</span>
              <span className="graph" aria-hidden="true">
                <span className="g-top"><span>Today · {shortDay(String(r.asOf))}</span><span className="g-goal">Goal · {f.go}</span></span>
                <span className="g-track">
                  <i className="g-ok" style={{ width: `${f.reached * 100}%` }} />
                  {f.reached < 1 && <i className="g-miss" style={{ left: `${f.reached * 100}%`, width: `${(1 - f.reached) * 100}%` }} />}
                  {f.reached < 1 && <b className="g-dot" style={{ left: `${f.reached * 100}%` }} />}
                  <b className="g-flag" />
                </span>
                <span className="g-bot">{f.reached < 1 ? <span style={{ position: "absolute", left: `clamp(78px, ${f.reached * 100}%, calc(100% - 78px))`, transform: "translateX(-50%)" }}>You will be here on {f.go}</span> : <span style={{ position: "absolute", right: 0 }}>Done by {f.go}</span>}</span>
              </span>
            </span>
            <span className="story-pct"><b>{f.pct}%</b><small>of the time is missing</small></span>
          </div>
          <span className="story-act"><AskButton label="Ask amax" name={`Ask amax: ${r.title}`} prompt={f.ask} pin={insightPin(r)} className="btn sm" /><PinButton pin={insightPin(r)} /></span>
        </article>);
    })}
    </div>
  );
}

/** Commercial: the same slim line, with how much of the contract is invoiced and how much is still to invoice (shares only, no amounts). */
function CommercialStories({ rows }: { rows: InsightRef[] }) {
  const sorted = [...rows].sort((a, b) => num(a.data.percent) - num(b.data.percent));
  return (
    <div className="stories">{sorted.map((r) => {
      const invoiced = num(r.data.invoiced), left = num(r.data.left);
      const ask = `Tell me how ${r.title} is going commercially so far, like a colleague would, in words only: no numbers, amounts or percentages. What is going well, what is still to send, and what should we do next?`;
      return (
        <article key={r.id} className="story pinnable" data-risk={r.title} style={{ ["--tone" as string]: "var(--violet)" }}>
          <div className="story-open">
            <span className="story-name"><b>{r.title}</b><small>{String(r.data.kind ?? "")}</small></span>
            <span className="story-mid">
              <span className="story-say">{r.body}</span>
              <span className="graph" aria-hidden="true">
                
                <span className="g-track"><i className="g-ok" style={{ width: `${invoiced}%` }} /><b className="g-flag" /></span>
              </span>
            </span>
            <span className="story-pct"><b>{invoiced}%</b><small>invoiced</small></span>
          </div>
          <span className="story-act"><AskButton label="Ask amax" name={`Ask amax: ${r.title}`} prompt={ask} pin={insightPin(r)} className="btn sm" /><PinButton pin={insightPin(r)} /></span>
        </article>);
    })}
    </div>
  );
}

/** People: one slim line per project. The people away in the next 90 days show as small badges (the biggest effect first); "See more" asks amax who else. */
function PeopleStories({ rows }: { rows: InsightRef[] }) {
  const sorted = [...rows].sort((a, b) => num(b.data.percent) - num(a.data.percent));
  return (
    <div className="stories">{sorted.map((r) => {
      const pct = num(r.data.percent), win = num(r.data.windowDays) || 90, away = num(r.data.away);
      const people = Array.isArray(r.data.people) ? (r.data.people as { name: string; days: number }[]) : [], shown = people.slice(0, 2), more = Math.max(away - shown.length, 0);
      const ask = `Who else is away from ${r.title} in the next ${win} days, and how much does each person affect it? Short and friendly, like a colleague.`;
      return (
        <article key={r.id} className="story pinnable" data-risk={r.title} style={{ ["--tone" as string]: meter(pct) }}>
          <div className="story-open">
            <span className="story-name"><b>{r.title}</b><small>{String(r.data.due ?? "")}</small></span>
            <span className="story-mid">
              <span className="away-k">Away · next {win} days</span>
              {shown.length > 0 ? (
                <span className="away">{shown.map((x, i) => (
                  <span key={x.name} className={i === 0 ? "away-p top" : "away-p"}>
                    <i aria-hidden="true">{x.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</i>
                    <span><b>{x.name}</b><small>{x.days} day{x.days === 1 ? "" : "s"}{i === 0 && away > 1 ? " · biggest effect" : ""}</small></span>
                  </span>))}
                  {more > 0 && <span className="away-more">+{more} more</span>}
                </span>
              ) : <span className="away-none">{r.body}</span>}
              <span className="graph" aria-hidden="true"><span className="g-track"><i className="g-ok" style={{ width: `${100 - pct}%` }} /><i className="g-miss" style={{ left: `${100 - pct}%`, width: `${pct}%` }} /></span></span>
            </span>
            <span className="story-pct"><b>{pct}%</b><small>of the plan at risk</small></span>
          </div>
          <span className="story-act"><AskButton label="See more" name={`See more: ${r.title}`} prompt={ask} pin={insightPin(r)} className="btn sm" /><PinButton pin={insightPin(r)} /></span>
        </article>);
    })}
    </div>
  );
}

export function Risks({ risks, tab, horizon }: { risks: InsightRef[]; tab: RiskTab; horizon: string }) {
  const rows = risks.filter((r) => r.data.tab === tab && (tab !== "delivery" || num(r.data.daysLeft) <= (horizon === "12m" ? 365 : 90)));
  return (
    <section className="card flush pinnable" id="risks" aria-labelledby="risks-title">
      <div className="card-head">
        <h2 id="risks-title">Projects at risk</h2>
        <nav className="seg" aria-label="Risk view">
          {RISK_TABS.map((t) => <a key={t} href={`/insights?horizon=${horizon}&risk=${t}#risks`} aria-current={t === tab ? "page" : undefined}>{TABS[t][0]}</a>)}
        </nav>
        <PinButton pin={viewPin(`Projects at risk, ${TABS[tab][0].toLowerCase()}`, horizon)} />
      </div>
      {!rows.length ? <p className="empty-line">No {TABS[tab][0].toLowerCase()} risks you can see.</p> : tab === "delivery" ? <DeliveryStories rows={rows} /> : tab === "commercial" ? <CommercialStories rows={rows} /> : <PeopleStories rows={rows} />}
    </section>
  );
}
