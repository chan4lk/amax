"use client";

import { useEffect, useRef } from "react";
import type { CardAsk } from "@amax/core";
import { OptionCards } from "./OptionCards";

type Props = { start: NonNullable<CardAsk["start"]>; onPick: (value: string) => void; onCancel: () => void };

export function FormStart({ start, onPick, onCancel }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>("input:not([disabled])")?.focus({ preventScroll: true }); }, []);
  return (
    <div className="cs-flow">
      <div className="cs-hero">
        <h3 className="cs-hero-q">{start.question}</h3>
        {start.lead && <p>{start.lead}</p>}
      </div>
      <div ref={box}><OptionCards legend={start.question} options={start.options} value="" onChange={onPick} /></div>
      <div className="cs-acts"><button className="cc-quiet" type="button" onClick={onCancel}>Cancel</button></div>
    </div>
  );
}
