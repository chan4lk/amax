import { describe, expect, it, vi } from "vitest";
import { REFRESH_MS, startRefresh } from "../components/overview/OverviewRefresh";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

describe("157 the Overview stays current", () => {
  it("AC-1 refreshes on focus and every minute while visible, never while hidden or while a filter is still loading, and stops cleanly", () => {
    vi.useFakeTimers();
    let clock = 0;
    const handlers = new Map<string, () => void>();
    const win = { setInterval, clearInterval, addEventListener: (e: string, f: () => void) => handlers.set(e, f), removeEventListener: (e: string) => handlers.delete(e) };
    const doc = { visibilityState: "visible" as DocumentVisibilityState };
    const refresh = vi.fn();
    let loading = false;
    const stop = startRefresh(win as never, doc, refresh, () => loading, () => clock);

    clock += REFRESH_MS; vi.advanceTimersByTime(REFRESH_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    clock += 10_000; handlers.get("focus")!(); handlers.get("focus")!();
    expect(refresh).toHaveBeenCalledTimes(2);
    loading = true;
    clock += REFRESH_MS; vi.advanceTimersByTime(REFRESH_MS); handlers.get("focus")!();
    expect(refresh).toHaveBeenCalledTimes(2);
    loading = false;
    doc.visibilityState = "hidden";
    clock += REFRESH_MS; vi.advanceTimersByTime(REFRESH_MS); handlers.get("focus")?.();
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
    expect(handlers.has("focus")).toBe(false);
    vi.useRealTimers();
  });
});
