"use client";

import { useId, useState, type ReactNode } from "react";
import { OptionCards, type Option } from "./OptionCards";

type Props = {
  legend: string; options: Option[]; value: string; other: string; date: string; dateLabel: string; note?: ReactNode; error?: string; pills?: boolean; disabled?: boolean;
  onPick: (value: string) => void; onDate: (iso: string) => void;
};
const OTHER = "~other";

export function DateOptions({ legend, options, value, other, date, dateLabel, note, error, pills, disabled, onPick, onDate }: Props) {
  const id = useId();
  const [open, setOpen] = useState(() => Boolean(date) && !options.some((o) => o.value === value));
  const pick = (v: string) => { setOpen(v === OTHER); if (v !== OTHER) onPick(v); };
  return (
    <div className="cs-dates">
      <OptionCards legend={legend} options={[...options, { value: OTHER, label: other }]} value={open ? OTHER : value} pills={pills} disabled={disabled} onChange={pick} />
      {open && (
        <div className="cs-picker">
          <label htmlFor={id}>{dateLabel}</label>
          <input id={id} type="date" className="cf-text cf-date" value={date} disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={`${id}-note`}
            onChange={(e) => onDate(e.target.value)} />
        </div>
      )}
      <p id={`${id}-note`} className={error ? "err" : "cs-calc"} aria-live="polite">{error ?? note ?? ""}</p>
    </div>
  );
}
