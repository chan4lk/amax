"use client";
import { useEffect, useRef, useState } from "react";
import type { Deal } from "../server/health-types";

const MS = 5200;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const long = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];
const day = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${Number(iso.slice(8, 10))}`;
const fmt = (n: number) => String(Math.round(n * 10) / 10);
const tone = (chance: number) => (chance >= 70 ? "var(--mint)" : chance >= 40 ? "var(--amber)" : "var(--coral)");

const WORKING_DAYS = 21;

function hint(month: string, free: number, deals: Deal[]) {
  if (!deals.length) return `No new work is due to start in ${month}. Use the ${fmt(free)} free for training, internal projects, or help on a deal that is still open.`;
  const d = [...deals].sort((a, b) => b.chance - a.chance)[0];
  const need = d.days ? Math.round((d.days / WORKING_DAYS) * 10) / 10 : null;
  const size = need === null ? "" : free >= need ? ` It needs about ${fmt(need)} people for a month, so you have enough to start.` : ` It needs about ${fmt(need)} people for a month and only ${fmt(free)} are free: plan a phased start, borrow people, or hire.`;
  if (d.chance >= 70) return `${d.title} is likely to be won. Pick who would start it now.${size}`;
  if (d.chance >= 40) return `${d.title} could go either way. Name who would start it, so you can move fast if it is won.${size}`;
  return `${d.title} is only a ${d.chance}% chance. Keep the free people on other work for now.${size}`;
}

export function SpareMonths({ months, spare, deals }: { months: string[]; spare: (number | null)[]; deals: Deal[] }) {
  const [at, setAt] = useState(0);
  const [over, setOver] = useState(false);
  const [keys, setKeys] = useState(false);
  const [still, setStill] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const paused = over || keys;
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
      <div className="sp-tabs" role="tablist" aria-label="Month">
        {months.map((m, i) => (
          <button key={m} type="button" role="tab" aria-selected={i === at} className={i === at ? "on" : undefined} style={{ ["--ms" as string]: `${MS}ms` }} onClick={() => setAt(i)}>
            <span>{long(m).slice(0, 3)}</span><small>{spare[i] === null ? "no plan" : fmt(spare[i] as number)}</small>
          </button>
        ))}
      </div>
      {still && months.length > 1 && <p className="sp-still">Months do not change by themselves because your device asks for reduced motion. Click a month to move.</p>}
      <div className="sp-stage" role="tabpanel" aria-live="polite">
        <div className="sp-free">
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
            <div key={d.number} className="sp-deal" style={{ ["--t" as string]: tone(d.chance) }}>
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
