import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import type { Health } from "../server/health-types";

export function HealthNeeds({ h }: { h: Health }) {
  return (
    <section className="card pinnable hb-needs" aria-label="Needs attention">
      <PinButton pin={healthPin("Needs attention", "attention", h.horizon)} />
      <h2>Needs attention</h2>
      <span className="muted">problems first, then what to keep an eye on</span>
      {!h.attention.length ? <p className="hb-allgood">Nothing needs attention</p> : (
        <ul className="hb-list">
          {h.attention.map((r) => (
            <li key={r.id} className="pinnable">
              <PinButton pin={healthPin(r.text, r.part, h.horizon)} />
              <span className={`hb-dotl ${r.level}`} aria-hidden="true" />
              <div><b>{r.text}</b><small>{r.detail}</small></div>
              <span className="sr-only">{r.level === "bad" ? "problem" : r.level === "warn" ? "watch" : "on plan"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
