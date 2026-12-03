import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import type { Health } from "../server/health-types";

const LANES = [["ok", "On track"], ["warn", "Tight"], ["bad", "Behind"]] as const;
const C = 2 * Math.PI * 54;

function Delivery({ h }: { h: Health }) {
  const d = h.delivery, total = d.rows.length || 1;
  const live = LANES.filter(([k]) => d.rows.some((r) => r.level === k)), gap = live.length > 1 ? 8 : 0;
  let used = 0;
  const arcs = live.map(([k]) => { const share = (d.rows.filter((r) => r.level === k).length / total) * C, at = used; used += share; return { k, len: Math.max(share - gap, 1), at }; });
  return (
    <section className="card pinnable hb-hero hb-delivery" aria-label="Delivery health">
      <PinButton pin={healthPin("Delivery health", "delivery", h.horizon)} />
      <h2 className="hb-k">Delivery health</h2>
      {d.state === "off" ? <p className="hb-fig hb-empty">Delivery is not installed or not visible to you</p> : !d.rows.length ? <p className="hb-fig hb-empty">No project has a go-live date in this window</p> : (
        <div className="hb-dv">
          <div className="hb-ring" role="img" aria-label={LANES.map(([k, l]) => `${d.rows.filter((r) => r.level === k).length} ${l}`).join(", ")}>
            <svg viewBox="0 0 132 132" aria-hidden="true">
              <defs>
                <linearGradient id="dv-ok" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5EEAD4" /><stop offset="1" stopColor="#14B8A6" /></linearGradient>
                <linearGradient id="dv-warn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FCD34D" /><stop offset="1" stopColor="#F59E0B" /></linearGradient>
                <linearGradient id="dv-bad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FB7185" /><stop offset="1" stopColor="#E11D48" /></linearGradient>
              </defs>
              <circle cx="66" cy="66" r="54" fill="none" strokeWidth="14" className="trk" />
              {arcs.map((a) => <circle key={a.k} cx="66" cy="66" r="54" fill="none" strokeWidth="14" strokeLinecap="round" className={a.k} strokeDasharray={`${a.len} ${C}`} strokeDashoffset={-(a.at + gap / 2)} transform="rotate(-90 66 66)" />)}
            </svg>
            <b>{d.onTrack}<small>/{d.rows.length}</small></b>
          </div>
          <ul className="hb-dvlist">{LANES.map(([k, label]) => {
            const names = d.rows.filter((r) => r.level === k).map((r) => r.name);
            return <li key={k} className={`${k} pinnable`}><PinButton pin={healthPin(`Delivery health, ${label}`, "delivery", h.horizon)} /><i /><b>{names.length}</b><span><em>{label}</em><small>{names.slice(0, 3).join(", ")}{names.length > 3 ? ` +${names.length - 3}` : ""}</small></span></li>;
          })}</ul>
        </div>
      )}
      {d.stale > 0 && <p className="muted">{d.stale === 1 ? "1 project" : `${d.stale} projects`} not refreshed by the last scan</p>}
    </section>
  );
}

function Money({ h }: { h: Health }) {
  const m = h.money, book = m.books[0], ready = m.ready.some((r) => r.total > 0);
  const invoiced = book && book.value > 0 ? Math.min(100, Math.round((book.invoiced / book.value) * 100)) : 0, left = 100 - invoiced;
  return (
    <section className="card pinnable hb-hero hb-money" aria-label="Money">
      <PinButton pin={healthPin("Money", "money", h.horizon)} />
      <h2 className="hb-k">Money</h2>
      {m.state === "hidden" ? <p className="hb-fig hb-empty">Money is for Finance and Leadership</p> : m.state === "off" ? <p className="hb-fig hb-empty">Finance is not installed</p> : !book ? <p className="hb-fig hb-empty">No contracts yet</p> : (
        <>
          <p className="hb-mbig"><b>{invoiced}%</b><span>of the contract value is invoiced{m.books.length > 1 ? ` (${book.currency} contracts only)` : ""}</span></p>
          <div className="hb-split" role="img" aria-label={`${invoiced}% invoiced, ${left}% still to invoice`}>
            <div className="inv pinnable" style={{ flexGrow: Math.max(invoiced, 20) }}><PinButton pin={healthPin("Money, invoiced", "money", h.horizon)} /><b>{invoiced}%</b><span>invoiced</span></div>
            {left > 0 && <div className="rest pinnable" style={{ flexGrow: Math.max(left, 20) }}><PinButton pin={healthPin("Money, still to invoice", "money", h.horizon)} /><b>{left}%</b><span>still to invoice</span></div>}
          </div>
          {ready && <p className="hb-ready"><i />Invoices are ready to send</p>}
        </>
      )}
    </section>
  );
}

export const HealthBand = ({ h }: { h: Health }) => <div className="hb-band"><Delivery h={h} /><Money h={h} /></div>;
