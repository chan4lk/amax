"use client";

import { useId } from "react";
import type { CardField } from "@amax/core";
import { isDate } from "@amax/core/form-dates";
import { DateOptions } from "./DateOptions";
import { dateError, monthsKey } from "./form-dates";
import { longDate } from "./review-step";

type DateField = Extract<CardField, { kind: "date" }>;
type Chip = DateField["chips"][number];
type Props = { field: DateField; values: Record<string, string>; fromLabel?: string; error?: string; disabled: boolean; asked?: boolean; onValue: (name: string, value: string) => void };

const isOn = (chip: Chip, field: DateField, values: Props["values"]) =>
  chip.months ? values[monthsKey(field.name)] === String(chip.months) : !values[monthsKey(field.name)] && chip.value === values[field.name];

function AskedDate({ field, values, message, disabled, onValue }: Omit<Props, "fromLabel" | "error" | "asked"> & { message?: string }) {
  const months = field.chips.some((c) => c.months), date = values[field.name] ?? "", key = months ? monthsKey(field.name) : field.name;
  const options = field.chips.map((c) => (c.months ? { value: String(c.months), label: c.label } : { value: c.value ?? "", label: c.label, hint: `(${longDate(c.value ?? "")})` }));
  const [before, after] = (field.ends ?? "").split("{date}");
  const note = field.ends && isDate(date) ? <>{before}<b>{longDate(date)}</b>{after}</> : undefined;
  return <DateOptions legend={field.label} options={options} value={values[key] ?? ""} other={field.other ?? ""} date={date} dateLabel={field.label} note={note} error={message} pills={months}
    disabled={disabled} onPick={(v) => onValue(key, v)} onDate={(v) => onValue(field.name, v)} />;
}

export function FormDate({ field, values, fromLabel, error, disabled, asked, onValue }: Props) {
  const id = useId();
  const message = error ?? dateError(field, values, fromLabel);
  if (asked && field.other) return <AskedDate field={field} values={values} message={message} disabled={disabled} onValue={onValue} />;
  const choose = (chip: Chip) => (chip.months ? onValue(monthsKey(field.name), String(chip.months)) : onValue(field.name, chip.value ?? ""));
  return (
    <div className="cf-field">
      <label htmlFor={id}>{field.label}</label>
      <input id={id} type="date" className="cf-text cf-date" value={values[field.name] ?? ""} disabled={disabled} aria-invalid={Boolean(message)}
        aria-describedby={`${id}-note`} onChange={(e) => onValue(field.name, e.target.value)} />
      <div className="cf-chips" role="group" aria-label={`${field.label}: quick picks`}>
        {field.chips.map((c) => (
          <button key={c.label} type="button" className={isOn(c, field, values) ? "chip on" : "chip"} aria-pressed={isOn(c, field, values)} disabled={disabled}
            onClick={() => choose(c)}>{c.label}</button>
        ))}
      </div>
      <p id={`${id}-note`} className={message ? "err" : "cf-hint"} aria-live="polite">{message ?? ""}</p>
    </div>
  );
}
