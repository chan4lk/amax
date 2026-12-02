import { horizonDays } from "../server/health-scope";
import { PinButton } from "@amax/ui";
import type { InsightRef } from "../contracts";
import { viewPin } from "../pins";
import { RISK_TABS, type RiskTab } from "../server/views";
import { RiskCommercial } from "./RiskCommercial";
import { RiskDelivery } from "./RiskDelivery";
import { RiskPeople } from "./RiskPeople";
import { num } from "./parts";

const LABEL: Record<RiskTab, string> = { delivery: "Delivery", commercial: "Commercial", people: "People" };
const VIEW = { delivery: RiskDelivery, commercial: RiskCommercial, people: RiskPeople };

export function Risks({ risks, tab, horizon }: { risks: InsightRef[]; tab: RiskTab; horizon: string }) {
  const rows = risks.filter((r) => r.data.tab === tab && (tab !== "delivery" || num(r.data.daysLeft) <= horizonDays(horizon === "12m" ? "12m" : "90d")));
  const View = VIEW[tab];
  return (
    <section className="card flush pinnable" id="risks" aria-labelledby="risks-title">
      <div className="card-head">
        <h2 id="risks-title">Projects at risk</h2>
        <nav className="seg" aria-label="Risk view">
          {RISK_TABS.map((t) => <a key={t} href={`/insights?horizon=${horizon}&risk=${t}#risks`} aria-current={t === tab ? "page" : undefined}>{LABEL[t]}</a>)}
        </nav>
        <PinButton pin={viewPin(`Projects at risk, ${LABEL[tab].toLowerCase()}`, horizon)} />
      </div>
      {rows.length ? <View rows={rows} /> : <p className="empty-line">No {LABEL[tab].toLowerCase()} risks you can see.</p>}
    </section>
  );
}
