import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import { monthName } from "../server/days";
import type { Health } from "../server/health-types";

const W = 600, H = 150, PAD = 22, TOP = 26, BASE = 28;

export function HealthSpare({ h }: { h: Health }) {
  const s = h.spare;
  const lo = Math.max(0, Math.floor(Math.min(...s.spare)) - 2), hi = Math.max(lo + 1, Math.max(...s.spare) + 1);
  const x = (i: number) => (s.spare.length > 1 ? PAD + (i * (W - 2 * PAD)) / (s.spare.length - 1) : W / 2);
  const y = (v: number) => H - BASE - ((v - lo) / (hi - lo)) * (H - BASE - TOP);
  const line = s.spare.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <section className="card pinnable hb-spare" aria-label="Spare capacity by month">
      <PinButton pin={healthPin("Spare capacity by month", "spare", h.horizon)} />
      <h2>Spare capacity by month</h2>
      <span className="muted">people free, in FTE{s.pipeline ? ` · open pipeline: ${s.pipeline}` : ""}</span>
      {s.state !== "ok" ? <p className="hb-empty">Allocations is not installed</p> : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spare FTE: ${s.months.map((m, i) => `${monthName(m, "short")} ${s.spare[i]}`).join(", ")}`}>
          <polyline points={`${PAD},${H - BASE} ${line} ${x(s.spare.length - 1)},${H - BASE}`} className="hb-area" />
          <polyline points={line} className="hb-line" />
          {s.spare.map((v, i) => <g key={s.months[i]}><circle cx={x(i)} cy={y(v)} r="4" className="hb-dot" /><text x={x(i)} y={y(v) - 9} textAnchor="middle" className="hb-val">{v}</text><text x={x(i)} y={H - 8} textAnchor="middle" className="hb-ax">{monthName(s.months[i], "short")}</text></g>)}
        </svg>
      )}
    </section>
  );
}
