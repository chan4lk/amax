import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import { grouped } from "../server/health-scope";
import type { Health } from "../server/health-types";

type Seg = { key: string; label: string; value: number };

function Bar({ label, segs }: { label: string; segs: Seg[] }) {
  return <div className="hb-bar" role="img" aria-label={label}>{segs.filter((s) => s.value > 0).map((s) => <i key={s.key} className={s.key} style={{ flexGrow: s.value }} />)}</div>;
}

const Legend = ({ segs }: { segs: Seg[] }) => <ul className="hb-legend">{segs.map((s) => <li key={s.key} className={s.key}><i />{s.label}</li>)}</ul>;

function Delivery({ h }: { h: Health }) {
  const d = h.delivery, worst = [...d.rows].filter((r) => r.flag).sort((a, b) => Math.abs(b.drift) - Math.abs(a.drift))[0];
  const segs: Seg[] = [{ key: "ok", label: `${d.onPlan} on plan`, value: d.onPlan }, { key: "warn", label: `${d.behind} behind`, value: d.behind }, { key: "bad", label: `${d.over} over`, value: d.over }];
  return (
    <section className="card pinnable hb-hero" aria-label="Delivery health">
      <PinButton pin={healthPin("Delivery health", "delivery", h.horizon)} />
      <h2 className="hb-k">Delivery health</h2>
      {d.state !== "ok" || !d.rows.length ? <p className="hb-fig hb-empty">{d.state === "off" ? "Allocations or Time is not installed" : "No planned project hours yet this month"}</p> : (
        <>
          <p className="hb-fig">{d.onPlan} of {d.rows.length} on plan <span>{worst ? `${worst.name} is ${Math.abs(worst.drift)}% ${worst.flag === "over" ? "over" : "behind"} plan` : "every project is within 20% of plan"}</span></p>
          <Bar label={segs.map((s) => s.label).join(", ")} segs={segs} />
          <Legend segs={segs} />
        </>
      )}
    </section>
  );
}

function Money({ h }: { h: Health }) {
  const m = h.money, first = m.ready[0], book = m.books[0];
  const segs: Seg[] = book ? [{ key: "inv", label: `Invoiced ${book.currency} ${grouped(book.invoiced)}`, value: book.invoiced }, { key: "rest", label: `Still to invoice ${book.currency} ${grouped(Math.max(0, book.value - book.invoiced))}`, value: Math.max(0, book.value - book.invoiced) }] : [];
  return (
    <section className="card pinnable hb-hero" aria-label="Money">
      <PinButton pin={healthPin("Money", "money", h.horizon)} />
      <h2 className="hb-k">Money</h2>
      {m.state === "hidden" ? <p className="hb-fig hb-empty">Money is for Finance and Leadership</p> : m.state === "off" ? <p className="hb-fig hb-empty">Finance is not installed</p> : (
        <>
          <p className="hb-fig">{first ? `${first.currency} ${grouped(first.total)}` : "Nothing"} <span>ready to invoice{book ? ` · ${book.currency} ${grouped(book.invoiced)} of ${grouped(book.value)} invoiced` : ""}</span></p>
          {book && <><Bar label={segs.map((s) => s.label).join(", ")} segs={segs} /><Legend segs={segs} /></>}
        </>
      )}
    </section>
  );
}

export const HealthBand = ({ h }: { h: Health }) => <div className="hb-band"><Delivery h={h} /><Money h={h} /></div>;
