import type { InsightRef } from "../contracts";
import { shortDay } from "../server/days";
import { meter, RiskLine, Trend } from "./RiskLine";
import { num } from "./parts";

const askFor = (title: string, go: string, late: boolean) => late
  ? `Give me a short, friendly summary of how ${title} is doing for its go-live on ${go}, then a few suggestions of what we can do to get it back on track. Talk like a colleague, and mark each suggestion 🔴 now, 🟠 soon or 🟢 keep an eye on.`
  : `How is ${title} doing for its go-live on ${go}? Give me a short, friendly summary and anything worth keeping an eye on, marked 🔴 now, 🟠 soon or 🟢 fine. Talk like a colleague.`;

function Bar({ r, reached, go }: { r: InsightRef; reached: number; go: string }) {
  const at = `${reached * 100}%`;
  return (
    <span className="graph" aria-hidden="true">
      <span className="g-top"><span>Today · {shortDay(r.asOf)}</span><span className="g-goal">Goal · {go}</span></span>
      <span className="g-track">
        <i className="g-ok" style={{ width: at }} />
        {reached < 1 && <i className="g-miss" style={{ left: at, width: `${(1 - reached) * 100}%` }} />}
        {reached < 1 && <b className="g-dot" style={{ left: at }} />}
        <b className="g-flag" />
      </span>
      <span className="g-bot">{reached < 1 ? <span style={{ position: "absolute", left: `clamp(78px, ${at}, calc(100% - 78px))`, transform: "translateX(-50%)" }}>You will be here on {go}</span> : <span style={{ position: "absolute", right: 0 }}>Done by {go}</span>}</span>
    </span>
  );
}

export function RiskDelivery({ rows }: { rows: InsightRef[] }) {
  return (
    <div className="stories">{[...rows].sort((a, b) => num(b.data.percent) - num(a.data.percent)).map((r) => {
      const d = r.data, left = num(d.daysLeft), need = d.needed == null ? null : num(d.needed), go = shortDay(String(d.goLive));
      const reached = need === null ? 0 : Math.max(Math.min(left / need, 1), 0), late = need === null || need > left;
      return <RiskLine key={r.id} r={r} tone={meter(num(d.percent))} big={num(d.percent)} label="of the time is missing" button="Ask amax" prompt={askFor(r.title, go, late)}
        sub={<>Live {go} · <Trend t={d.trend} />{d.stale ? " · not refreshed" : ""}</>} mid={<><span className="story-say">{r.body}</span><Bar r={r} reached={reached} go={go} /></>} />;
    })}</div>
  );
}
