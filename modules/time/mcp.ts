import { z } from "zod";
import type { McpToolDef } from "@amax/core";
import type { Viewer } from "@amax/auth";
import { isoWeek, read, tool } from "./mcp-kit";
import { bulkTools } from "./mcp-bulk";
import { settingsTools } from "./mcp-settings";
import { utilisationTools } from "./mcp-utilisation";
import { reminderTools } from "./mcp-reminders";
import { requestTools } from "./mcp-requests";
import { ctxFor } from "./server/context";
import { cardFields, checkCard, type CardInput } from "./server/card";
import { correctEntry, deleteEntry } from "./server/correct";
import { correctCard, deleteCard, logCard, proposeLog } from "./server/entry-card";
import { proposeWeek, weekCard } from "./server/week-card";
import { approveWeek, rejectWeek, remindWeek } from "./server/decide";
import { logTime } from "./server/log";
import { logOnce } from "./server/replay";
import { myWeek } from "./server/my";
import { hoursTrend } from "./server/overview";
import { hoursLeaders } from "./server/leaders";
import { reopenWeek } from "./server/reopen";
import { getTimesheet, personWeek, personWeekOf } from "./server/sheet";
import { submitWeek } from "./server/submit";
import { submitCard } from "./server/submit-card";
import { teamWeek } from "./server/team";
import { wantedWeek } from "./server/weeks";

const week = isoWeek.optional().describe("ISO week such as 2026-W42; the latest week if left out");
// 070 AC-9: a write never falls back to a week picked by the server's clock.
const ref = z.object({ weekId: z.string().uuid().optional(), person: z.string().optional().describe("Name or email"),
  week: isoWeek.optional().describe("ISO week such as 2026-W42; required when naming a person") });

export const mcpTools: McpToolDef[] = [
  tool({ ...read, pin: "view", name: "get_team_week", description: "Team timesheets for a week: hours per day, share logged by agents, status, and who you can approve. With `projectId` (or `project`, a name from the week's projects), just that project's hours (073: ThisWeek's project rows pin to it by id).", input: z.object({ week, project: z.string().optional(), projectId: z.uuid().optional() }),
    run: async (v, a) => {
      const t = await teamWeek(v, wantedWeek(a.week));
      if (!a.project && !a.projectId) return t;
      // 073 review round 1: a pin names the project by id, so a rename never breaks it (059).
      const p = t.projects.find((x) => (a.projectId ? x.id === a.projectId : x.name.toLowerCase() === a.project!.toLowerCase()));
      return p ? { week: t.key, project: p.name, hours: p.hours } : null;
    } }),
  tool({ ...read, pin: "view", name: "get_hours_trend", description: "Hours logged per ISO week up to the latest, by agents and by people, from submitted and approved weeks only (drafts don't count), optionally for one project (the Overview chart).",
    input: z.object({ weeks: z.number().int().min(1).max(52).optional(), projectId: z.string().uuid().optional() }), run: (v, a) => hoursTrend(v, a) }),
  tool({ ...read, pin: "view", name: "get_hours_leaders", description: "Who logged the most hours in a calendar month (YYYY-MM; default: the month the Overview's Shipped tab counts, the tenant's clock as a UTC month), up to the clock's day: every live entry dated in it, drafts included, agents' hours for the person counted, from the timesheets you may see; top 5, ties by the latest entry, then name.", input: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional() }), run: (v, a) => hoursLeaders(v, a) }),
  tool({ ...read, pin: "view", name: "get_my_week", description: "Your own timesheet for a week, by project and day, with its status.", input: z.object({ week }),
    run: (v, a) => myWeek(v, wantedWeek(a.week)) }),
  tool({ ...read, pin: "view", name: "get_timesheet", description: "One person-week: by weekId (a row on Team time), by week and userId for someone with no timesheet yet (Not started), or your own week, optionally just one project's row.",
    input: z.object({ weekId: z.string().uuid().optional(), week, userId: z.string().uuid().optional().describe("With week: a person who has no timesheet that week (Not started on Team time)"),
      project: z.string().optional().describe("Project name, for one row of the week (yours, or by weekId)"),
      projectId: z.uuid().optional().describe("Project id, for one row of the week: what a pin passes (073 review round 1)") }),
    run: (v, a) => getTimesheet(v, a) }),
  tool({ ...read, pin: { id: "weekId", of: personWeekOf }, name: "get_person_week", description: "One person's timesheet week by its weekId (what an approval row on the Overview pins): who, which week, its status, hours and agent hours, and its entries for whoever may approve it.",
    input: z.object({ weekId: z.uuid() }), run: (v, a) => personWeek(v, a.weekId) }),
  tool({ name: "log_time", description: "Log hours against a project for a day (YYYY-MM-DD in the person's own calendar; a Saturday or Sunday needs weekend: true, after the person confirms the weekend work). Time logged through MCP counts as agent time. On your own SUBMITTED or APPROVED week it is refused: ask with request_time_addition instead. In chat, settle which proposal before the card unless they named one or said none, a proposal is pinned or its page is open (use it), or the entry comes from a commit: call list_proposals with the projectKey and likelyForMe true. No rows: log it with no proposal, without asking. Otherwise always ask, even when one row is clearly likeliest (it goes first): call offer_answers with \"Which proposal is it for?\" and up to five answers \"<proposal key> · <title>\", for example \"CON-014 · Invoice export to PDF\", in the rows' order (likeliest first; their why orders them and isn't shown): always the full proposal key the row gives (CON-014), never just the project key (CON); at most 60 characters, shortening the title, never the key, then \"None\".", scope: "write", permission: "time:log",
    input: z.object({ projectKey: z.string(), hours: z.number().positive().max(24), day: z.string().describe("YYYY-MM-DD, the person's local date"), billable: z.boolean().optional(), note: z.string().optional(), agent: z.string().optional(),
      clientRef: z.string().min(1).max(100).optional().describe("Your own id for this entry; a retry with the same id and input logs nothing twice"),
      weekend: z.boolean().optional().describe("true to log a Saturday or Sunday, once the person confirms they worked it"),
      proposalKey: z.string().optional().describe("The proposal on this project the hours went to, e.g. CON-014; its approved hours then count on it") }),
    propose: proposeLog, card: logCard, service: logTime, run: (v, a, s = "mcp") => logOnce(v, a, s) }),
  tool({ name: "correct_time_entry", description: "Fix one time entry of a DRAFT or REJECTED week (for a submitted or approved week of your own, use request_time_change). Copy its project, day and current hours (and the person, when it isn't yours) from get_my_week or get_timesheet, so the confirm card shows them; then give the new hours, billable flag, note or project. The day can't change; delete the entry and log it again instead. Someone else's entry needs a reason, which they are told.", scope: "write", permission: "time:log",
    input: z.object({ ...cardFields, hours: z.number().positive().max(24).optional(), billable: z.boolean().optional(), note: z.string().max(500).optional(), projectKey: z.string().optional(), reason: z.string().optional(), entryId: z.string().uuid(),
      proposalKey: z.string().nullable().optional().describe("The proposal the hours went to, on the entry's project; null removes it. Moving the entry to another project removes it too") }),
    propose: (v: Viewer, a: CardInput) => checkCard(v, a), card: correctCard, service: correctEntry, run: (v, a, s = "mcp") => correctEntry(ctxFor(v, s), a) }),
  tool({ name: "delete_time_entry", description: "Remove one time entry from a draft or rejected week (for a submitted or approved week of your own, use request_time_change with remove: true). Copy its project, day and hours (and the person, when it isn't yours) from get_my_week or get_timesheet, so the confirm card shows them. Someone else's entry needs a reason, which they are told.", scope: "write", permission: "time:log",
    input: z.object({ ...cardFields, reason: z.string().optional(), entryId: z.string().uuid() }),
    propose: (v: Viewer, a: CardInput) => checkCard(v, a), card: deleteCard, service: deleteEntry, run: (v, a, s = "mcp") => deleteEntry(ctxFor(v, s), a) }),
  tool({ name: "submit_week", description: "Submit your timesheet for a week for approval. Missing working days are a warning on the card, not a refusal.", scope: "write", permission: "time:submit", input: z.object({ week: isoWeek.describe("ISO week such as 2026-W42") }),
    card: submitCard, service: submitWeek, run: (v, a, s = "mcp") => submitWeek(ctxFor(v, s), a) }),
  tool({ name: "approve_week", description: "Approve a submitted timesheet. Approved weeks are locked.", scope: "write", permission: "time:approve", input: ref,
    propose: proposeWeek("approve"), card: weekCard("approve"), service: approveWeek, run: (v, a, s = "mcp") => approveWeek(ctxFor(v, s), a) }),
  tool({ name: "reject_week", description: "Send a submitted timesheet back with a comment saying what to fix.", scope: "write", permission: "time:approve", input: ref.extend({ comment: z.string() }),
    propose: proposeWeek("reject"), card: weekCard("reject"), service: rejectWeek, run: (v, a, s = "mcp") => rejectWeek(ctxFor(v, s), a) }),
  tool({ name: "remind_week", description: "Remind someone to submit their timesheet. Notifications (030) delivers it through their bell and chosen channels; if notifications is switched off it is only recorded, so tell the person yourself if it is urgent. An optional message goes with it.", scope: "write", permission: "time:approve", input: ref.extend({ message: z.string().optional() }),
    propose: proposeWeek("remind"), card: weekCard("remind"), service: remindWeek, run: (v, a, s = "mcp") => remindWeek(ctxFor(v, s), a) }),
  tool({ name: "reopen_week", description: "Unlock an approved timesheet so it can change. Admin only; give a reason.", scope: "write", permission: "time:admin", input: ref.extend({ reason: z.string() }),
    propose: proposeWeek("reopen"), card: weekCard("reopen"), service: reopenWeek, run: (v, a, s = "mcp") => reopenWeek(ctxFor(v, s), a) }),
  ...requestTools,
  ...bulkTools,
  ...settingsTools,
  ...utilisationTools,
  ...reminderTools,
];
