import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Effect = () => void | (() => void);
const hooks = vi.hoisted(() => ({ pending: false, effects: [] as Effect[], started: [] as (() => void)[] }));
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  useEffect: (fn: Effect) => { hooks.effects.push(fn); },
  useTransition: () => [hooks.pending, (fn: () => void) => { hooks.started.push(fn); }],
}));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/", useSearchParams: () => new URLSearchParams("") }));

const { OverviewRefresh, REFRESH_MS, startRefresh } = await import("../components/overview/OverviewRefresh");
const { PanelFilters } = await import("../components/overview/PanelFilters");

const filters = [
  { param: "hw", label: "Period", value: "12", options: [{ value: "12", label: "Last 12 weeks" }, { value: "26", label: "Last 26 weeks" }] },
  { param: "hp", label: "Project", value: "", options: [{ value: "", label: "All projects" }, { value: "p-1", label: "Contoso Portal" }] },
];

// Renders a component the way React would while a transition is pending: its effects run, and their cleanups are
// what React calls when the transition settles.
function renderPending(render: () => unknown): () => void {
  hooks.pending = true;
  hooks.effects = [];
  render();
  const cleanups = hooks.effects.map((fn) => fn()).filter((c): c is () => void => typeof c === "function");
  hooks.pending = false;
  return () => cleanups.forEach((c) => c());
}

const pickIn = (label: string, value: string) => {
  const tree = PanelFilters({ filters }) as ReactElement<{ children: ReactElement<{ "aria-label": string; onChange: (e: unknown) => void }>[] }>;
  tree.props.children.find((s) => s.props["aria-label"] === label)!.props.onChange({ target: { value } });
  hooks.started.splice(0).forEach((fn) => fn());
};

afterEach(() => { vi.useRealTimers(); router.replace.mockReset(); router.refresh.mockReset(); });

describe("157 a refresh never aborts something still loading", () => {
  it.each([
    ["a Period change", () => { pickIn("Period", "26"); return renderPending(() => PanelFilters({ filters })); }, "/?hw=26"],
    ["a Project change", () => { pickIn("Project", "p-1"); return renderPending(() => PanelFilters({ filters })); }, "/?hp=p-1"],
    ["an earlier refresh", () => {
      vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, setInterval: () => 0, clearInterval() {} });
      vi.stubGlobal("document", { visibilityState: "visible" });
      const settle = renderPending(() => OverviewRefresh());
      vi.unstubAllGlobals();
      return settle;
    }, null],
  ])("AC-1 the minute's refresh and a focus wait while %s is loading, then run", (_n, start, href) => {
    vi.useFakeTimers();
    let clock = 0;
    const focus: (() => void)[] = [];
    const win = { setInterval, clearInterval, addEventListener: (_e: string, f: () => void) => focus.push(f), removeEventListener() {} };
    const refresh = vi.fn();
    const settle = start();
    if (href) expect(router.replace).toHaveBeenCalledWith(href, { scroll: false });
    const stop = startRefresh(win as never, { visibilityState: "visible" }, refresh, undefined, () => clock);
    clock += REFRESH_MS; vi.advanceTimersByTime(REFRESH_MS); focus.forEach((f) => f());
    expect(refresh).not.toHaveBeenCalled();
    settle();
    clock += REFRESH_MS; vi.advanceTimersByTime(REFRESH_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
  });
});
