"use client";
import { useEffect, useRef, useState } from "react";
import { PinButton } from "@amax/ui";
import { healthPin } from "../pins";
import type { Deal } from "../server/health-types";
import { day, fmt, hint, long, tone } from "./spare-text";

const MS = 5200;
export function SpareMonths({ months, spare, deals, horizon }: { months: string[]; spare: (number | null)[]; deals: Deal[]; horizon: string }) {
  const [at, setAt] = useState(0);
  const [over, setOver] = useState(false);
  const [keys, setKeys] = useState(false);
  const [still, setStill] = useState(false);
  const [stopped, setStopped] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const paused = over || keys || stopped;
  useEffect(() => { setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    const card = root.current?.closest("section");
    if (!card) return;
    const enter = () => setOver(true), leave = () => setOver(false);
    card.addEventListener("mouseenter", enter);
    card.addEventListener("mouseleave", leave);
    return () => { card.removeEventListener("mouseenter", enter); card.removeEventListener("mouseleave", leave); };
  }, []);
  useEffect(() => {
    if (paused || still || months.length < 2) return;
    const t = setTimeout(() => setAt((i) => (i + 1) % months.length), MS);
    return () => clearTimeout(t);
  }, [at, paused, still, months.length]);

  const month = months[at], free = spare[at] ?? 0, none = spare[at] === null, list = deals.filter((d) => d.month === month), name = long(month);
  const full = Math.min(10, Math.floor(free)), half = full < 10 && free - Math.floor(free) >= 0.25 ? 1 : 0;
  return (
    <div ref={root} className={paused ? "sp paused" : "sp"} onFocus={(e) => setKeys(e.target.matches(":focus-visible"))} onBlur={() => setKeys(false)}>
      <div className="sp-top">
        <div className="sp-tabs" role="tablist" aria-label="Month">
          {months.map((m, i) => (
            <button key={m} type="button" role="tab" aria-selected={i === at} className={i === at ? "on" : undefined} style={{ ["--ms" as string]: `${MS}ms` }} onClick={() => setAt(i)}>
              <span>{long(m).slice(0, 3)}</span><small>{spare[i] === null ? "no plan" : fmt(spare[i] as number)}</small>
            </button>
          ))}
        </div>
        {!still && months.length > 1 && <button type="button" className="sp-pause" aria-pressed={stopped} onClick={() => setStopped((x) => !x)}><i aria-hidden="true" />Pause months</button>}
      </div>
      {still && months.length > 1 && <p className="sp-still">Months do not change by themselves because your device asks for reduced motion. Click a month to move.</p>}
      <div className="sp-stage" role="tabpanel" aria-live={paused || still ? "polite" : "off"}>
        <div className="sp-free pinnable">
          <PinButton pin={healthPin("Spare capacity by month", "spare", horizon)} />
          <span className="sp-k">{name} · people free</span>
          <b className="sp-big">{none ? "–" : fmt(free)}<small>{none ? "no plan yet" : "people free"}</small></b>
          <p>{none ? `Nobody has been planned onto projects for ${name} yet, so there is nothing to compare.` : free < 0.5 ? `Almost everyone is fully booked in ${name}.` : `About ${Math.round(free)} ${Math.round(free) === 1 ? "person's" : "people's"} time is not booked on any project in ${name}.`}</p>
          <span className="sp-people" aria-hidden="true" hidden={none}>
            {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < full ? "f" : i < full + half ? "h" : undefined} />)}
            {free > 10 && <em>+{Math.round(free - 10)}</em>}
          </span>
        </div>
        <div className="sp-deals">
          <span className="sp-k">Deals that could land in {name}</span>
          {list.length ? list.map((d) => (
            <div key={d.number} className="sp-deal pinnable" style={{ ["--t" as string]: tone(d.chance) }}>
              <PinButton pin={{ label: `${d.number} ${d.title}`, tool: "get_opportunity", args: { opportunityId: d.id } }} />
              <b>{d.title}</b>
              <span>{d.client ? `${d.client} · ` : ""}closes {day(d.close)}{d.competing ? ` · against ${d.competing}` : ""}</span>
              <i>{d.chance}%</i>
            </div>
          )) : <div className="sp-none">No deals expected to close in {name}.</div>}
          <p className="sp-tip"><i />{none ? `Plan ${name} in Allocations and this tip will say who to start on a deal.` : hint(name, free, list)}</p>
        </div>
      </div>
    </div>
  );
}
