import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import type { Health } from "../server/health-types";

export function HealthStats({ h }: { h: Health }) {
  return (
    <div className="hb-stats" role="list" aria-label="Health figures">
      {h.stats.map((s) => (
        <div className={s.bad ? "card pinnable hb-stat bad" : "card pinnable hb-stat"} role="listitem" key={s.key}>
          <PinButton pin={healthPin(s.label, s.key, h.horizon)} />
          <div className="hb-k">{s.label}</div>
          <div className="hb-big">{s.value}</div>
          <div className="hb-sub">{s.sub}</div>
        </div>
      ))}
    </div>
  );
}
