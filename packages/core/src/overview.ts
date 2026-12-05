// What a module puts on the Overview (068). The page knows these shapes, never the modules: each
// module's `overview` hook returns its parts, and every part carries the pin that resolves to it.
export type OverviewTone = "info" | "good" | "attention" | "problem";
export type OverviewPin = { label: string; tool: string; args: Record<string, unknown> };

/** A stat ticket at the top. `percent` draws its bar; `order` places it among the other modules' tickets. */
export type OverviewTicket = { key: string; order: number; tone: OverviewTone; label: string; value: string; note: string; percent?: number; pin: OverviewPin };

/**
 * A decision waiting on the viewer. `since` is when it started waiting (oldest shows first);
 * `prompt` is what "Ask amax" fills in, with the record pinned. Never a direct write.
 */
/**
 * `snoozeDays` (116): a nudge, not a decision; "Not now" hides it that many days in the person's browser.
 * 162: `group` places the row under its heading in the Overall summary. A `release` row is a recently completed
 * release: `since` is when it completed, and `download`, when set, is its PROD release note (a read, not chat).
 */
export type OverviewWaiting = { id: string; group: OverviewGroup; title: string; detail: string | null; context: string; raisedBy: string; agent: boolean; since: string; action: string; prompt: string; pin: OverviewPin; snoozeDays?: number; download?: string; fold?: OverviewFold };

/**
 * 164 review round 2: items sharing a fold `key` show at most `keep` by name, counted after the person's snoozes, so
 * snoozing one brings the next forward. The fold's one `more` item stands for the rest: of `total` named items in all,
 * those neither shown nor snoozed, titled `one` or `many` ("{n}" is how many); with none left it isn't shown.
 */
export type OverviewFold = { key: string; keep: number; more?: { total: number; one: string; many: string; rest?: number } };

/** A fold's `more` title for n left over: `one` or `many`, "{n}" filled in. */
export const foldTitle = (more: { one: string; many: string }, n: number) => (n === 1 ? more.one : more.many).replace("{n}", String(n));

/**
 * Final pass: how many things an item stands for. A fold's `more` item stands for the rest it counts (set by
 * foldWaiting), so section counts and "Oldest 6 of N" count people, not cards.
 */
export const waitingCount = (i: OverviewWaiting) => i.fold?.more?.rest ?? 1;

/** 164 review round 2: the summary's items with snoozed ones hidden and each fold applied (see OverviewFold). */
export function foldWaiting(items: OverviewWaiting[], hidden: (id: string) => boolean): OverviewWaiting[] {
  const named = new Map<string, number>();
  const snoozed = new Map<string, number>();
  for (const i of items) if (i.fold && !i.fold.more && hidden(i.id)) snoozed.set(i.fold.key, (snoozed.get(i.fold.key) ?? 0) + 1);
  const kept = items.filter((i) => !hidden(i.id)).filter((i) => {
    if (!i.fold || i.fold.more) return true;
    const n = named.get(i.fold.key) ?? 0;
    named.set(i.fold.key, n + 1);
    return n < i.fold.keep;
  });
  return kept.flatMap((i) => {
    const more = i.fold?.more;
    if (!more) return [i];
    const key = i.fold!.key;
    const rest = more.total - Math.min(named.get(key) ?? 0, i.fold!.keep) - (snoozed.get(key) ?? 0);
    return rest > 0 ? [{ ...i, title: foldTitle(more, rest), fold: { ...i.fold!, more: { ...more, rest } } }] : [];
  });
}

/** 162 AC-2: the Overall summary's groups, in the order they show. */
export const OVERVIEW_GROUPS = ["decision", "approval", "alert", "release"] as const;
/** 163 review: how many recently completed releases the summary shows; the producer and the card share this one limit. */
export const OVERVIEW_RELEASES = 5;
export type OverviewGroup = (typeof OVERVIEW_GROUPS)[number];

/** A read-only select that changes a panel through the URL. Only listed values are accepted. */
export type OverviewFilter = { param: string; label: string; value: string; options: { value: string; label: string }[] };

type PanelBase = { key: string; title: string; slot: "main" | "aside"; order: number; pin: OverviewPin };

/**
 * 160: one way of ranking a card's top contributor, shown as a tab. `empty` is what the tab says when no one qualifies;
 * `failed` when its module couldn't read it. `pin` resolves to that ranking.
 */
export type OverviewLeader = { tab: string; person: { name: string; note: string } | null; empty: string; failed?: boolean; pin: OverviewPin };

export type OverviewPanel = PanelBase & (
  | { kind: "series"; labels: string[]; series: { name: string; data: number[] }[]; filters: OverviewFilter[] }
  | { kind: "share"; total: string; caption: string; parts: { label: string; value: number; pin: OverviewPin }[] }
  | { kind: "metric"; label: string; value: string; change: number | null; leaders: OverviewLeader[] }
  | { kind: "progress"; items: { id: string; label: string; done: number; total: number; note: string; problem: boolean; pin: OverviewPin }[] }
  | { kind: "list"; items: { id: string; title: string; detail: string; tone: OverviewTone; pin: OverviewPin }[]; href: string; hrefLabel: string }
);

/** 160: `leaders` are a module's rankings for another module's metric panel (keyed `group`), added to it as tabs. */
/** 162: a summary group pinned as a whole, such as the list of completed releases; 163: `href` is its "View all" page. */
export type OverviewGroupHead = { group: OverviewGroup; pin: OverviewPin; href?: string };
export type OverviewPart = { tickets?: OverviewTicket[]; waiting?: OverviewWaiting[]; groups?: OverviewGroupHead[]; panels?: OverviewPanel[]; leaders?: { group: string; leader: OverviewLeader }[]; lede?: string };

/** URL inputs a hook may read: the series panel's filters, already checked against their options. */
export type OverviewQuery = Record<string, string | undefined>;
