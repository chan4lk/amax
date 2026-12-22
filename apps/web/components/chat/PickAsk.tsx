"use client";

type Props = { typed: string; closest: string; onUse: () => void; onAdd: () => void };

export function PickAsk({ typed, closest, onUse, onAdd }: Props) {
  return (
    <div className="cf-pick-ask" role="alert">
      <p>Did you mean {closest}?</p>
      <button type="button" className="chip" onClick={onUse}>Use {closest}</button>
      <button type="button" className="chip" onClick={onAdd}>Add “{typed}”</button>
    </div>
  );
}
