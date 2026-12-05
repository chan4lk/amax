"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

export const REFRESH_MS = 60_000;
const FOCUS_GAP_MS = 5_000;

let inFlight = 0;

// 157 review: a refresh started while a filter navigation or an earlier refresh is still loading aborts it, so on a
// slow server the filter never lands. Each pending transition counts itself here, and the refresh waits for none.
export function useOverviewBusy(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    inFlight += 1;
    return () => { inFlight -= 1; };
  }, [pending]);
}
const busy = () => inFlight > 0;

type Win = Pick<Window, "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval">;
type Doc = Pick<Document, "visibilityState">;

// 157 AC-1 (SCRUM-7): refresh when the window regains focus and every minute while the page is visible; never while
// the tab is hidden or while something is still loading. A quick run of focus events refreshes once. Returns the stop.
export function startRefresh(win: Win, doc: Doc, refresh: () => void, isBusy: () => boolean = busy, now: () => number = Date.now): () => void {
  let last = now();
  const run = (minGap: number) => {
    if (doc.visibilityState !== "visible" || isBusy() || now() - last < minGap) return;
    last = now();
    refresh();
  };
  const onFocus = () => run(FOCUS_GAP_MS);
  const timer = win.setInterval(() => run(0), REFRESH_MS);
  win.addEventListener("focus", onFocus);
  return () => {
    win.clearInterval(timer);
    win.removeEventListener("focus", onFocus);
  };
}

/** Keeps the Overview's server-rendered blocks current without a full reload (router.refresh keeps client state). */
export function OverviewRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  useOverviewBusy(pending);
  useEffect(() => startRefresh(window, document, () => start(() => router.refresh())), [router]);
  return null;
}
