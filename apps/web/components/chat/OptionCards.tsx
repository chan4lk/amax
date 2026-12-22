"use client";

import { useId } from "react";
import { Icon, icons, type IconName } from "@amax/ui";

export type Option = { value: string; label: string; hint?: string; icon?: string; soon?: string };
type Props = { legend: string; options: Option[]; value: string; pills?: boolean; disabled?: boolean; onChange: (value: string) => void };

const iconOf = (name?: string) => (name && name in icons ? <span className="cs-ic"><Icon name={name as IconName} /></span> : null);
const classOf = (o: Option, value: string) => `cs-opt${o.value === value ? " on" : ""}${o.soon ? " off" : ""}`;

export function OptionCards({ legend, options, value, pills, disabled, onChange }: Props) {
  const id = useId();
  return (
    <fieldset className={pills ? "cs-opts cs-pills" : "cs-opts"} disabled={disabled}>
      <legend className="cs-sr">{legend}</legend>
      {options.map((o, i) => (
        <label key={o.value} className={classOf(o, value)}>
          <input type="radio" name={id} value={o.value} checked={o.value === value} disabled={Boolean(o.soon)} aria-disabled={o.soon ? true : undefined}
            aria-labelledby={`${id}-${i}`} aria-describedby={o.hint || o.soon ? `${id}-${i}-d` : undefined} onChange={() => onChange(o.value)} />
          {!pills && <span className="cs-radio" aria-hidden="true" />}
          {iconOf(o.icon)}
          <span className="cs-opt-text"><b id={`${id}-${i}`}>{o.label}</b>{o.hint && <small>{o.hint}</small>}</span>
          {o.soon && <span className="cs-soon">{o.soon}</span>}
          {(o.hint || o.soon) && <span className="cs-sr" id={`${id}-${i}-d`}>{[o.hint, o.soon].filter(Boolean).join(", ")}</span>}
        </label>
      ))}
    </fieldset>
  );
}
