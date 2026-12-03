import type { ScreenProps } from "@amax/core";
import type { Viewer } from "@amax/auth";
import { Card, EmptyState, PinButton } from "@amax/ui";
import { HORIZONS } from "../contracts";
import { healthPin } from "../pins";
import { boardPackCsv } from "../server/csv";
import { shortDay } from "../server/days";
import { getHealth } from "../server/health";
import { getInsights, horizonOf, riskTabOf } from "../server/views";
import { Briefing } from "./Briefing";
import { Health } from "./Health";
import { Jobs } from "./Jobs";
import { Market } from "./Market";
import { Opportunities } from "./Opportunities";
import { ExportLink } from "./parts";
import { Risks } from "./Risks";
import { Talent } from "./Talent";
import { Trends } from "./Trends";
import "./insights.css";

const LABEL = { "90d": "Next 90 days", "12m": "Next 12 months" } as const;

export async function InsightsPage({ viewer, searchParams }: ScreenProps) {
  const v = (viewer as Viewer | null) ?? null;
  if (!v) return <><h1>Insights</h1><Card><EmptyState icon="spark" title="Sign in to see insights" hint="Insights come from the database once you're signed in." /></Card></>;
  const r = await getInsights(v, horizonOf(searchParams?.horizon));
  const h = await getHealth(v, r.horizon);
  const over = Number(h.stats.find((x) => x.key === "over")?.value) || 0, certs = Number(h.stats.find((x) => x.key === "certifications")?.value) || 0;
  return (
    <div className="insights">
      <div className="head">
        <div><div className="eyebrow">{LABEL[r.horizon]} · from {shortDay(r.today)}</div><h1>Insights</h1><p className="sumline pinnable"><PinButton pin={healthPin("Insights summary", "delivery", r.horizon)} />{h.delivery.state === "ok" && <b>{h.delivery.onTrack} of {h.delivery.rows.length} projects on track.</b>}{over ? ` ${over} ${over === 1 ? "person is" : "people are"} over 100%.` : ""}{certs ? ` ${certs} certification${certs === 1 ? "" : "s"} expire soon.` : ""}</p><div className="hb-chips"><span className="pinnable">{h.scope === "all" ? "Everyone" : `My projects · ${h.projects}`}<PinButton pin={{ label: "People and projects in this view", tool: "get_health", args: { horizon: r.horizon } }} /></span></div><p className="lede">Agents read your projects, people, pipeline and the market every week, then tell you where you&apos;re heading and what to do next.</p></div>
        <div className="actions">
          <nav className="seg" aria-label="Horizon">{HORIZONS.map((h) => <a key={h} href={`/insights?horizon=${h}`} aria-current={h === r.horizon ? "page" : undefined}>{LABEL[h]}</a>)}</nav>
          <ExportLink filename={`insights-board-pack-${r.today}.csv`} csv={boardPackCsv(r)} label="Board pack" />
        </div>
      </div>
      {r.notes.map((n) => <p className="note" key={n}>{n}</p>)}
      <Health h={h} />
      <Briefing points={r.briefing} horizon={r.horizon} />
      <Risks risks={r.risks} tab={riskTabOf(searchParams?.risk)} horizon={r.horizon} />
      <Opportunities items={r.opportunities} horizon={r.horizon} />
      <div className="cols even">
        <Talent t={r.talent} horizon={r.horizon} today={r.today} />
        <Market m={r.market} horizon={r.horizon} />
      </div>
      <div className="cols even">
        <Trends trends={r.trends} horizon={r.horizon} />
        <Jobs jobs={r.jobs} canSwitch={r.canSwitch} horizon={r.horizon} />
      </div>
    </div>
  );
}
