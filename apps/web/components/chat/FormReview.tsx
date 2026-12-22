"use client";

type Line = { label: string; value: string };
type Props = { title: string; lead?: string; lines: Line[]; warning?: string; button?: string; busy: boolean; blocked?: boolean; notice?: string; info?: string; onEdit: () => void; onCancel: () => void; onConfirm: () => void };

export function FormReview({ title, lead, lines, warning, button, busy, blocked, notice, info, onEdit, onCancel, onConfirm }: Props) {
  return (
    <div className="cf-review cs-flow">
      {lead && <p className="cc-help">{lead}</p>}
      <div className="cs-sum">
        <h3 className="cf-review-title">{title}</h3>
        <dl>
          {lines.map((l) => (
            <div key={l.label}><dt>{l.label}</dt>{l.value ? <dd>{l.value}<span className="cs-tick" aria-hidden="true">✓</span></dd> : <dd className="cs-none">Not given</dd>}</div>
          ))}
        </dl>
        {warning && <p className="cf-warn" role="alert">⚠ {warning}</p>}
        {notice && <p className="err" role="alert">{notice}</p>}
        {info && <p className="cc-help" aria-live="polite">{info}</p>}
        {busy ? <p className="muted">Working on it…</p> : (
          <>
            <div className="cs-sum-acts">
              <button className="cs-edit" type="button" onClick={onEdit}>Edit</button>
              <button className="btn-continue" type="button" disabled={blocked} onClick={onConfirm}>{button ?? "Confirm"}</button>
            </div>
            <div className="cs-acts cs-center"><button className="cc-quiet" type="button" onClick={onCancel}>Cancel</button></div>
          </>
        )}
      </div>
    </div>
  );
}
