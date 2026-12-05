import { foldTitle, type OverviewPart, type OverviewWaiting } from "@amax/core";
import { can, type Viewer } from "@amax/auth";
import { CONNECT } from "./server/context";
import { missingFor, type Missing } from "./server/missing";
import { read } from "./server/context";
import { githubAppStatus, myGitAccounts } from "./server/read";

/** 164 AC-5: how many people are named before the rest become one alert. */
const NAMED = 2;
const FOLD = "git-accounts.missing";

/**
 * 116 AC-5: Overview's alerts ask a person to connect GitHub while it would credit them: they can connect, the
 * workspace has the GitHub app, and they hold no GitHub login yet. "Not now" hides it for 30 days in that browser.
 */
async function own(v: Viewer): Promise<OverviewWaiting[]> {
  if (!can(v, CONNECT) || (await myGitAccounts(v)).github) return [];
  return [{
    id: "git-accounts.connect-github", group: "alert", title: "Connect GitHub", detail: "so your commits and proposals are credited to you", context: "Git accounts",
    raisedBy: "amax", agent: true, since: new Date().toISOString(), action: "Ask amax · Connect GitHub", prompt: "Connect my GitHub",
    pin: { label: "Your Git accounts", tool: "get_my_git_identities", args: {} }, snoozeDays: 30,
  }];
}

const named = (m: Missing): OverviewWaiting => ({
  id: `git-accounts.missing:${m.personId}`, group: "alert", title: `${m.name} hasn't connected GitHub`,
  detail: `${m.projects.length ? `${m.projects.join(", ")} · ` : ""}their commits aren't credited to them`, context: "Git accounts", raisedBy: "amax", agent: true,
  since: m.joinedOn ? `${m.joinedOn}T00:00:00.000Z` : new Date().toISOString(), action: "Ask amax · Remind to connect", prompt: `Remind ${m.name} to connect GitHub`,
  pin: { label: m.name, tool: "get_person", args: { personId: m.personId } }, snoozeDays: 30, fold: { key: FOLD, keep: NAMED },
});

/**
 * Review round 1: "Not now" hides an alert by id in the browser, so the rest-alert's id names its members. Snoozed, it
 * comes back as soon as the set changes (someone new without GitHub), instead of hiding them for 30 days.
 */
const membersKey = (ms: Missing[]) => {
  let h = 0;
  for (const c of ms.map((m) => m.personId).sort().join(",")) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
};

const MORE = { one: "1 more person hasn't connected GitHub", many: "{n} more people haven't connected GitHub" };

const rest = (n: number, all: Missing[]): OverviewWaiting => ({
  // Review round 2: the summary re-counts the rest after snoozes (foldWaiting); final pass: one wording, MORE.
  id: `git-accounts.missing-more:${membersKey(all)}`, group: "alert", title: foldTitle(MORE, n), detail: "Ask amax lists them",
  fold: { key: FOLD, keep: NAMED, more: { total: all.length, ...MORE } },
  context: "Git accounts", raisedBy: "amax", agent: true, since: new Date().toISOString(), action: "Ask amax · Who hasn't connected", prompt: "Who hasn't connected GitHub?",
  pin: { label: "People without GitHub", tool: "list_people_without_github", args: {} }, snoozeDays: 30,
});

/**
 * 164 AC-4, AC-5: an Admin's or a project manager's alerts about others, longest first. The summary names at most NAMED
 * of those not snoozed and folds the rest into one (review round 2: the browser knows the snoozes, the server doesn't).
 * Review round 3: every person is sent, so however many are snoozed the next ones are there to name.
 */
async function others(v: Viewer): Promise<OverviewWaiting[]> {
  // The caller checked the app is ready. Final pass: when amax can't tell (a module off), there are no alerts about others.
  const answer = await read(v, (tx) => missingFor(tx, v));
  if (!answer.ran) return [];
  const missing = answer.people;
  return [...missing.map(named), ...(missing.length > NAMED ? [rest(missing.length - NAMED, missing)] : [])];
}

/** 119 AC-2: every GitHub alert follows the app's state, so an incomplete or unreadable app invites nobody. */
export async function gitAccountsOverview(v: Viewer): Promise<OverviewPart> {
  if ((await githubAppStatus(v)).state !== "ready") return {};
  const waiting = [...(await own(v)), ...(await others(v))];
  return waiting.length ? { waiting } : {};
}
