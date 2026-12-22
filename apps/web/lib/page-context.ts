import type { Viewer } from "@amax/auth";
import type { ChatSuggestion, ChatWelcome, ModuleManifest } from "@amax/core";
import type { Registry } from "@amax/mcp";
import { routeIn } from "./registry";

// 070 amendment 4: where the person is, as chat sees it. The path is matched against installed routes on the
// server; the page is context for the model, never permission (every tool keeps its own checks).
export type PageSuggestion = { label: string; prompt: string; card?: string; answer?: { tool: string; args: Record<string, string> }; icon?: string };
export type PageInfo = { module: string; page: string; label: string; params: Record<string, string>; suggestions: PageSuggestion[]; welcome?: ChatWelcome };

const MAX_SUGGESTIONS = 3;

function segments(path: string): string[] | null {
  try {
    return path.split("?")[0].split("/").filter(Boolean).map((s) => decodeURIComponent(s));
  } catch {
    return null;
  }
}

async function usable(s: ChatSuggestion, viewer: Viewer, params: Record<string, string>, tools: Set<string>) {
  if (!tools.has(s.tool)) return false;
  try {
    return s.when ? await s.when(viewer as never, params) : true;
  } catch {
    return false;
  }
}

/** 073: suggestions for the records pinned to chat, from the module that declares their read tool; failures offer nothing. */
async function forPins(mods: ModuleManifest[], viewer: Viewer, pins: PinnedArgs[], tools: Set<string>): Promise<PageSuggestion[]> {
  const all = await Promise.all(pins.flatMap((p) => mods.flatMap((m) => (m.pinSuggestions ?? []).filter((s) => s.tool === p.tool)
    .map((s) => s.suggest(viewer as never, p.args).catch(() => [])))));
  return all.flat().filter((s) => tools.has(s.tool)).map(({ label, prompt }) => ({ label, prompt }));
}

const asPage = (s: ChatSuggestion): PageSuggestion => ({ label: s.label, prompt: s.prompt, ...(s.card ? { card: s.tool } : {}), ...(s.answer ? { answer: { tool: s.tool, args: s.answer } } : {}), ...(s.icon ? { icon: s.icon } : {}) });

export type PinnedArgs = { tool: string; args: Record<string, unknown> };

// 081: a pin's offer and the page's own suggestion can be the same step ("New proposal" on the Proposals page with its
// view pinned). Chat shows each label once, the first one, which is the pin's: more specific, and listed first anyway.
const unique = (all: PageSuggestion[]) => all.filter((s, i) => all.findIndex((x) => x.label === s.label) === i);

export async function pageInfo(mods: ModuleManifest[], registry: Registry, viewer: Viewer, path: string, pins: PinnedArgs[] = []): Promise<PageInfo | null> {
  const parts = segments(path);
  if (!parts?.length) return null;
  const found = routeIn(mods, parts[0], parts.slice(1));
  if (!found) return null;
  const owner = mods.find((m) => m.routes.includes(found.route)) ?? found.mod;
  const tools = new Set(registry.toolsFor(viewer).map((t) => t.name));
  const offered = (owner.chatSuggestions ?? []).filter((s) => s.routes.includes(found.route.path));
  const checks = await Promise.all(offered.map((s) => usable(s, viewer, found.params, tools)));
  const pinned = await forPins(mods, viewer, pins, tools);
  const shown = offered.filter((_, i) => checks[i]).map(asPage);
  const label = [found.route.title, owner.pageLabel?.(found.params)].filter(Boolean).join(" · ");
  return { module: owner.id, page: found.route.title, label, params: found.params, ...(owner.chatWelcome ? { welcome: owner.chatWelcome } : {}),
    suggestions: [...shown.filter((s) => s.card), ...unique([...pinned, ...shown.filter((s) => !s.card)]).slice(0, MAX_SUGGESTIONS)] };
}
