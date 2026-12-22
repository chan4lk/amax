"use client";

import type { PageSuggestion } from "../../lib/page-context";
import { ChipIcon } from "./chip-icons";

export const ASK_HERE: PageSuggestion = { label: "What can you help me do here?", prompt: "What can you help me do here?", icon: "sparkle" };

export function Suggestions({ items, onPick }: { items: PageSuggestion[]; onPick: (s: PageSuggestion) => void }) {
  if (items.length === 0) return null;
  return (
    <ul className="c-suggest" aria-label="Suggestions for this page">
      {[...items, ASK_HERE].map((s) => (
        <li key={s.label}><button type="button" className="chip" onClick={() => onPick(s)}><ChipIcon suggestion={s} />{s.label}</button></li>
      ))}
    </ul>
  );
}
