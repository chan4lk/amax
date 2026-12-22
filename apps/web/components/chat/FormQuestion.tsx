"use client";

import { useEffect, useRef, useState } from "react";
import type { CardForm } from "@amax/core";
import type { FieldCheck } from "@amax/chat";
import { asking } from "./ask-step";
import { Field } from "./CardForm";
import { AnswerBubble, AskBubble } from "./ChatBubbles";
import type { Values } from "./form-values";
import { summaryLines } from "./review-step";

type Props = {
  form: CardForm; values: Values; check: FieldCheck; verified: boolean; checking: boolean; busy: boolean; notice?: string; info?: string;
  onValue: (name: string, value: string) => void; onDone: () => void; onFill: () => void; onCancel: () => void;
};

const FOCUSABLE = "input:not([type=hidden]):not([disabled]), button:not([disabled])";

export function FormQuestion({ form, values, check, verified, checking, busy, notice, info, onValue, onDone, onFill, onCancel }: Props) {
  const [answered, setAnswered] = useState<string[]>([]), [queued, setQueued] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const now = asking(form, values, answered);
  const name = now?.field.name;
  const empty = !now || !values[now.field.name]?.trim();
  const stale = check.field === name && (checking || empty), wrong = check.field === name && Boolean(check.message) && !stale;
  const unasked = Boolean(check.field) && form.fields.some((f) => f.name === check.field) && !values[check.field!]?.trim();
  const elsewhere = check.message && check.field !== name && !checking && !unasked ? check.message : undefined;
  const blocked = busy || checking || wrong || empty;
  function next() {
    if (checking && !busy && !empty) return setQueued(true);
    if (blocked || !now) return;
    const done = [...answered, now.field.name];
    if (asking(form, values, done)) setAnswered(done);
    else onDone();
  }
  useEffect(() => { box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true }); }, [name]);
  useEffect(() => { if (queued && !checking) { setQueued(false); next(); } }, [queued, checking]);
  if (!now) return null;
  const lines = summaryLines(form, values);
  const said = answered.flatMap((n) => {
    const f = form.fields.find((x) => x.name === n), line = lines.find((l) => l.label === f?.label);
    return f && line ? [{ name: n, question: form.ask?.questions[n] ?? f.label, ...line }] : [];
  });
  const last = now.step === now.of;
  return (
    <form className="cq cs-flow" aria-label="One question at a time" onSubmit={(e) => { e.preventDefault(); next(); }}>
      {form.ask?.start && form.ask.lead && <AskBubble>{form.ask.lead}</AskBubble>}
      {said.map((l) => <div key={l.name} className="cs-flow"><AskBubble>{l.question}</AskBubble><AnswerBubble label={l.label} value={l.value} /></div>)}
      <AskBubble step={`${now.step} of ${now.of}`}>
        <p className="cq-ask" aria-live="polite">{now.question}</p>
        {now.confirm && <p className="cc-help">Check this one before you go on.</p>}
      </AskBubble>
      {(notice ?? elsewhere) && <p className="err" role="alert">{notice ?? elsewhere}</p>}
      {info && <p className="cc-help" aria-live="polite">{info}</p>}
      <div ref={box}><Field key={now.field.name} asked field={now.field} fields={form.fields} values={values} check={stale ? { ...check, message: undefined } : check} verified={verified} disabled={busy} onValue={onValue} /></div>
      <div className="cs-acts">
        <button className="cc-quiet" type="button" onClick={onFill}>Fill it all at once</button>
        <button className="cc-quiet" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn-continue" type="submit" disabled={busy || wrong || empty} aria-busy={checking}>{last ? "Review" : "Continue"}<span aria-hidden="true">→</span></button>
      </div>
    </form>
  );
}
