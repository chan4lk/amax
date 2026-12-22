"use client";

import { useRef, useState } from "react";
import type { CardForm as Form } from "@amax/core";
import type { Edits, FieldCheck } from "@amax/chat";
import { CHECK_FAILED } from "@amax/chat/field-check";
import { CardForm } from "./CardForm";
import { checkResultOf, confirmLabel, edited, fill, generalOf, refusalOf, startTyped, startValues, withValue, type Values } from "./form-values";
import { FormReview } from "./FormReview";
import { FormQuestion } from "./FormQuestion";
import { FormStart } from "./FormStart";
import { asking, startStage } from "./ask-step";
import { missingRequired } from "./form-when";
import { press, reviewLines, type Press, type Stage } from "./review-step";

type Props = {
  form: Form; input: Record<string, unknown>; fallback: string; busy: boolean; note?: string; field?: string; onConfirm: (edits: Edits) => void; onEdit: () => void; onCancel: () => void; onCheck: (edits: Edits) => Promise<FieldCheck>;
};
const CHECK_MS = 8000;
const timed = (p: Promise<FieldCheck>) => Promise.race([p, new Promise<FieldCheck>((ok) => setTimeout(() => ok(CHECK_FAILED), CHECK_MS))]).catch(() => CHECK_FAILED);

export function FormConfirm({ form, input, fallback, busy, note, field, onConfirm, onEdit, onCancel, onCheck }: Props) {
  const [values, setValues] = useState<Values>(() => startValues(form, input));
  const [check, setCheck] = useState<FieldCheck>(() => refusalOf(form, note, field).check);
  const [notice, setNotice] = useState(() => refusalOf(form, note, field).notice);
  const [verified, setVerified] = useState(false), [info, setInfo] = useState<string | undefined>(form.note), [shown, setShown] = useState(note);
  const [checking, setChecking] = useState(false), [stage, setStage] = useState<Stage>(() => startStage(form, values));
  const typed = useRef<Set<string> | null>(null);
  typed.current ??= startTyped(form, values);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), asked = useRef(0);
  if (note !== shown) {
    setShown(note);
    const r = refusalOf(form, note, field);
    if (note) { setCheck(r.check); setNotice(r.notice); setVerified(false); }
  }
  function ask(next: Values) {
    if (timer.current) clearTimeout(timer.current);
    const n = ++asked.current;
    setChecking(true);
    setVerified(false);
    timer.current = setTimeout(async () => {
      const res = await timed(onCheck(edited(form, next))), r = checkResultOf(res);
      if (n === asked.current) { setCheck((before) => checkResultOf(res, before).check); setNotice(r.notice); setInfo(r.note); setVerified(r.verified); setChecking(false); }
    }, 350);
  }

  function onValue(name: string, value: string) {
    typed.current!.add(name);
    const next = withValue(form, values, typed.current!, name, value);
    setValues(next);
    setNotice(undefined);
    ask(next);
  }
  const blocked = busy || checking || Boolean(check.message) || missingRequired(form, values);
  function go(button: Press) {
    const step = press(form, stage, button);
    setStage(step.stage);
    if (step.send === "confirm") onConfirm(edited(form, values)); else if (step.send === "cancel") onCancel();
  }
  if (stage === "start" && form.ask?.start) return <FormStart start={form.ask.start} onPick={() => setStage(asking(form, values, []) ? "ask" : "summary")} onCancel={() => go("cancel")} />;
  const said = { notice: notice ?? generalOf(form, check), info: checking ? undefined : info };
  if (stage === "ask") return <FormQuestion form={form} values={values} check={check} verified={verified} checking={checking} busy={busy} {...said} onValue={onValue} onDone={() => go("add")} onFill={() => go("fill")} onCancel={() => go("cancel")} />;
  if (form.review && stage === "summary") {
    return <FormReview title={fill(form.review.title, values)} lead={form.review.lead && fill(form.review.lead, values)} lines={reviewLines(form, values)} warning={check.warn?.message} button={form.review.button} busy={busy} blocked={blocked} notice={notice ?? check.message} info={said.info}
      onEdit={() => go("edit")} onCancel={() => go("cancel")} onConfirm={() => go("confirm")} />;
  }
  return (
    <>
      <CardForm form={form} values={values} check={check} verified={verified} notice={notice} disabled={busy} onValue={onValue} />
      {info && !checking && <p className="cc-help" aria-live="polite">{info}</p>}
      {busy ? <p className="muted">Working on it…</p> : (
        <div className="cc-acts">
          <button className="btn sm primary" type="button" disabled={blocked} onClick={() => go("add")}>{confirmLabel(form, values, fallback)}</button>
          {!form.review && <button className="cc-quiet" type="button" onClick={onEdit}>Edit</button>}
          <button className="cc-quiet" type="button" onClick={() => go("cancel")}>Cancel</button>
        </div>
      )}
    </>
  );
}
