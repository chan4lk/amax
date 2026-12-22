"use client";

import { useEffect } from "react";

export type PickItem = { value: string; label: string; detail?: string; adds?: boolean };
type Props = { id: string; items: PickItem[]; active: number; query: string; onPick: (index: number) => void };

function Marked({ label, query }: { label: string; query: string }) {
  const at = query.trim() ? label.toLowerCase().indexOf(query.trim().toLowerCase()) : -1;
  if (at < 0) return <>{label}</>;
  const end = at + query.trim().length;
  return <>{label.slice(0, at)}<b>{label.slice(at, end)}</b>{label.slice(end)}</>;
}

export const optionId = (id: string, index: number) => `${id}-o${index}`;

export function PickList({ id, items, active, query, onPick }: Props) {
  useEffect(() => { document.getElementById(optionId(id, active))?.scrollIntoView({ block: "nearest" }); }, [id, active]);
  return (
    <ul className="cf-pick-list" role="listbox" id={id}>
      {items.map((item, i) => (
        <li key={`${item.adds ? "+" : ""}${item.value}`} id={optionId(id, i)} role="option" aria-selected={i === active}
          className={[i === active ? "on" : "", item.adds ? "adds" : ""].join(" ").trim() || undefined}
          onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(i)}>
          {item.adds ? item.label : <Marked label={item.label} query={query} />}
          {item.detail && <span className="cf-pick-detail"> · {item.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
