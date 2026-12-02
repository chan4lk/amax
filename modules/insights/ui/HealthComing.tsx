import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import { shortDay } from "../server/days";
import type { Health } from "../server/health-types";

export function HealthComing({ h }: { h: Health }) {
  return (
    <section className="card pinnable hb-coming" aria-label="Coming up">
      <PinButton pin={healthPin("Coming up", "coming", h.horizon)} />
      <h2>Coming up</h2>
      <span className="muted">in date order, over the next 90 days</span>
      {!h.coming.length ? <p className="hb-allgood">Nothing dated is coming up</p> : (
        <ol className="hb-tl">
          {h.coming.map((c) => (
            <li key={c.id} className="pinnable">
              <PinButton pin={{ ...healthPin(c.text, "coming", h.horizon), args: { horizon: h.horizon, part: "coming", id: c.id } }} />
              <time dateTime={c.on} className="hb-when">{shortDay(c.on)}</time>
              <div><b>{c.text}</b><small>{c.detail}</small></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
