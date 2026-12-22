import type { PageSuggestion } from "../../lib/page-context";

const PATHS: Record<string, string> = {
  "add-person": "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M19 8v6M16 11h6",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  chart: "M5 20V12M12 20V6M19 20v-5",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4",
  plus: "M12 5v14M5 12h14",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  chat: "M4 5h16v11H9l-5 4z",
};

const kindOf = (s: PageSuggestion) => s.icon && PATHS[s.icon] ? s.icon : s.card ? "plus" : s.answer ? "list" : "chat";

export function ChipIcon({ suggestion }: { suggestion: PageSuggestion }) {
  return (
    <svg className="chip-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-icon={kindOf(suggestion)}>
      <path d={PATHS[kindOf(suggestion)]} />
    </svg>
  );
}
