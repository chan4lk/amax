"use client";

import { useId, useState, type KeyboardEvent } from "react";
import type { CardField } from "@amax/core";
import { closestOf } from "@amax/core/form-match";
import { PickAsk } from "./PickAsk";
import { optionId, PickList } from "./PickList";
import { pickItems } from "./pick-items";

type Pick = Extract<CardField, { kind: "pick" }>;
type Props = { field: Pick; value: string; error?: string; disabled: boolean; onChange: (value: string) => void };

const labelOf = (field: Pick, value: string) => field.options.find((o) => o.value === value)?.label ?? value;

export function FormPick({ field, value, error, disabled, onChange }: Props) {
  const id = useId();
  const [text, setText] = useState(() => labelOf(field, value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [asking, setAsking] = useState<string | null>(null);
  const items = open ? pickItems(field, text) : [];
  const settle = (shown: string, picked: string) => { setText(shown); onChange(picked); setOpen(false); setAsking(null); };

  function choose(i: number) {
    const item = items[i];
    if (!item) return;
    if (!item.adds) return settle(item.label, item.value);
    if (!text.trim()) return;
    const closest = closestOf(text, field.options.map((o) => o.label));
    if (closest) { setAsking(closest); setOpen(false); return; }
    settle(text.trim(), text.trim());
  }

  function type(next: string) {
    setText(next); setOpen(true); setActive(0); setAsking(null);
    const exact = field.options.find((o) => o.label.toLowerCase() === next.trim().toLowerCase());
    onChange(exact ? exact.value : field.free ? next : "");
  }

  function key(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (items.length ? (a + step + items.length) % items.length : 0));
    } else if (e.key === "Enter" && open && items.length) { e.preventDefault(); choose(active); }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
  }

  const listId = `${id}-list`;
  return (
    <div className="cf-field cf-pick">
      <label htmlFor={id}>{field.label}</label>
      <input id={id} className="cf-text" role="combobox" autoComplete="off" value={text} disabled={disabled}
        aria-expanded={open && items.length > 0} aria-controls={listId} aria-autocomplete="list" aria-invalid={Boolean(error)}
        aria-activedescendant={open && items.length ? optionId(listId, active) : undefined} aria-describedby={`${id}-note`}
        onChange={(e) => type(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={key} />
      {open && items.length > 0 && <PickList id={listId} items={items} active={active} query={text} onPick={choose} />}
      {asking && <PickAsk typed={text.trim()} closest={asking} onUse={() => settle(asking, field.options.find((o) => o.label === asking)?.value ?? asking)} onAdd={() => settle(text.trim(), text.trim())} />}
      <p id={`${id}-note`} className={error ? "err" : "cf-hint"} aria-live="polite">{error ?? ""}</p>
    </div>
  );
}
