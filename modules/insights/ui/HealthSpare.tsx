import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import type { Health } from "../server/health-types";
import { SpareMonths } from "./SpareMonths";

export function HealthSpare({ h }: { h: Health }) {
  const s = h.spare;
  return (
    <section className="card pinnable hb-spare" aria-label="Spare capacity by month">
      <PinButton pin={healthPin("Spare capacity by month", "spare", h.horizon)} />
      <h2>Spare capacity by month</h2>
      <span className="muted">people free, in FTE{s.pipeline ? ` · open pipeline: ${s.pipeline}` : ""}</span>
      {s.state !== "ok" ? <p className="hb-empty">Allocations is not installed</p> : <SpareMonths months={s.months} spare={s.spare} deals={s.deals} horizon={h.horizon} />}
    </section>
  );
}
