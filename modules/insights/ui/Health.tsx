import type { Health as HealthData } from "../server/health-types";
import { HealthBand } from "./HealthBand";
import { HealthComing } from "./HealthComing";
import { HealthNeeds } from "./HealthNeeds";
import { HealthSpare } from "./HealthSpare";
import { HealthStats } from "./HealthStats";
import "./health.css";
import "./health-lists.css";

export function Health({ h }: { h: HealthData }) {
  return (
    <div className="hb" role="region" aria-label="Health board">
      <HealthBand h={h} />
      <HealthStats h={h} />
      <div className="hb-cols"><HealthSpare h={h} /><HealthNeeds h={h} /></div>
      <HealthComing h={h} />
      {h.notes.map((n) => <p className="note" key={n}>{n}</p>)}
    </div>
  );
}
