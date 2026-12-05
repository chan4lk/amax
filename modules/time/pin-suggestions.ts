import type { PinSuggestion } from "@amax/core";
import type { Viewer } from "@amax/auth";
import { notStartedIn } from "./server/not-started";
import { read } from "./server/read";
import { getTimesheet } from "./server/sheet";
import { decidePrompt, notStartedPrompt } from "./ui/prompts";

// 073: Team time's rows carry only their pin; pinning one offers the action that fits that person, so approving a
// flagged week or reminding one person is two clicks (+, then the suggestion) with nothing to type.
const first = (name: string) => name.split(/\s+/)[0];
const str = (x: unknown) => (typeof x === "string" ? x : null);

// 164 review round 3: an Overview approval row pins the same person-week through get_person_week, with the same offer.
const suggest = (async (v: Viewer, args: Record<string, unknown>) => {
    const weekId = str(args.weekId), week = str(args.week), userId = str(args.userId);
    if (args.project) return [];
    // A Not started person (no timesheet yet) is pinned by week and user id.
    if (!weekId && week && userId) {
      const [p] = await read(v, (tx) => notStartedIn(tx, v, week, [userId]));
      return p?.ok ? [{ label: `Remind ${first(p.name)}`, prompt: notStartedPrompt(p.name, userId, week), tool: "remind_weeks" }] : [];
    }
    if (!weekId) return [];
    const s = (await getTimesheet(v, { weekId })) as { week: string; personName?: string; status?: string; canApprove?: boolean } | null;
    if (!s?.personName || !s.canApprove) return [];
    const who = { weekId, personName: s.personName };
    if (s.status === "submitted") return [{ label: `Approve ${first(s.personName)}'s timesheet`, prompt: decidePrompt("Approve", who, s.week), tool: "approve_week" }];
    if (s.status === "draft" || s.status === "rejected") return [{ label: `Remind ${first(s.personName)}`, prompt: decidePrompt("Remind", who, s.week), tool: "remind_week" }];
    return [];
}) as PinSuggestion["suggest"];

export const pinSuggestions: PinSuggestion[] = [{ tool: "get_timesheet", suggest }, { tool: "get_person_week", suggest }];
