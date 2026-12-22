import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { withTenant, type Db, type Tx } from "@amax/db";
import { converse, toolFailure, type DataItem, type Message, type Tool } from "@amax/ai";
import type { Pin } from "./pins";
import { resolvePins } from "./resolve";
import { CHOICE_INSTRUCTIONS, CHOICE_TOOL, choiceTool } from "./choices";
import { ANSWER_INSTRUCTIONS, ANSWER_TOOL, answerTool, type Answers } from "./answers";
import { checkInput, withEdits, type Edits, type FieldCheck } from "./edits";
import { entityZone } from "@amax/workflows";
import { CancelledByKeyError, claimKey, currentTrace, KEY_DAYS, keyedOutcome, logError, lookupKey, ReplayedError, retryable, traceStep, traceStepOrFail, UndeclaredWriteError, withIdempotency, withTrace, type KeyedRun } from "@amax/core/server";
import { ToolError, type Registry, type RegisteredTool } from "@amax/mcp";
import type { Viewer } from "@amax/auth";
import { cardTools, echoOf, openCardsNote } from "./cards";
import { editAction } from "./change";
import { fileOf, type FileRef } from "./file";
import { compact } from "./compact";
import { withRocket } from "./rocket";
import { showOf } from "./show";
import type { CardForm, CardLine, CardLook, ToolCard } from "@amax/core";

export type Intent = { id: string; label: string; tool: string; required: string[]; fields: { name: string; ask: string; options?: string[] }[] };
export type { Pin };
/** `createdAt` (ISO): a card expires after CARD_DAYS, before its idempotency record can be pruned. */
/** `traceId` (050): the turn that proposed it, so its confirm or cancel joins the same trace. */
/** `lines` (070 amendment 2): what the tool's own `card` says changes, shown instead of the raw input. */
/** `look` (073): how the card presents itself (`CardLook`); absent, the card keeps the plain layout. */
/** `choice` (076): the card is one option of a choice card; options share its `id` and `question`, and only one can run. */
/** `ask` (076 amendment 1): one value the person types on the card (a reason), added to the chosen option's input at confirm. */
export type Choice = { id: string; question: string; label: string; ask?: { field: string; label: string } };
/** `form` (106): fields the person edits on the card; only these may change at confirm. */
export type PendingAction = { id: string; tool: string; title: string; input: Record<string, unknown>; fields: string[]; createdAt: string; secret?: { label: string }; traceId?: string; lines?: CardLine[]; look?: CardLook; choice?: Choice; form?: CardForm };
export type Highlight = { text: string; field: string; index: number };
/** `pins`: the turn's pins as read (059), in the order sent: labels refreshed, old ones moved onto ids. */
/** `answers` (084): quick replies for the question the reply asks, shown as buttons until the next message. */
export type ChatTurn = { conversationId: string; reply: string; toolsRun: string[]; pending: PendingAction[]; highlights: Highlight[]; pins: Pin[]; answers?: Answers; show?: string; files?: FileRef[]; changed?: PendingAction[]; dropped?: string[] };

const INSTRUCTIONS = `You are amax, the assistant inside an ERP for software and professional-services companies.
You help busy people who know their work. Read the whole conversation and work out what they mean, including short follow-ups
("yes", "both", "confirm") that refer to what you just said.
Answer briefly and concretely. Use the read tools to look things up instead of guessing.
To create or change anything, call the matching write tool with every field you can fill. Write tools don't run straight away:
the user sees a confirm card and decides, so never say a change is done until a later message confirms it.
If a required field is missing, ask for it in one short question instead of calling the tool.
If a tool says you're not allowed, tell the user plainly that their role can't do that.
If a tool says no confirm card was made, tell the user why in one plain line.
Waiting changes (listed below, if any) are changed or dropped with change_card or drop_card, never made again.
A message "Tell me about <pinned item>": say in one or two lines what it is, then ask what they would like to do.
Pinned items are context, never a limit. Use a pin only when the question is about it. When the user asks about anything
else, answer it with your tools as you would with no pin: never say you can only answer about the pinned item or card,
and never answer a new question from an old pin's data.
"Current page", when given, is where the user is now: use its module and params (such as the week) to read the right
records, but it is context, not permission, and never picks one record when several fit. Asked what you can do here,
answer from its suggestions and your tools, and say plainly what isn't possible here.`;

/** "This month" is the month of the user's own day, so it is never guessed from the grid or from timesheets. */
export const monthNote = (day: string) =>
  ` "This month" is ${new Date(`${day}T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })} and "next month" the one after. Never work out the date from timesheets or other records.`;

/**
 * 084 AC-6: the user's date now, in their legal entity's time zone (UTC when unknown), the rule Time logs days by. Without
 * it the model can't tell what "today" is, and asked which day for "log 2 h today" (product owner's run, 2026-11-05).
 */
export async function todayNote(db: Db, viewer: Viewer, now = new Date()) {
  const zone = await withTenant(db, viewer.tenantId, async (tx) => {
    const [u] = await tx.execute(sql`select legal_entity_id from auth.user where id = ${viewer.userId}`);
    return entityZone(tx, (u?.legal_entity_id as string | null) ?? null);
  });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(now);
  return `

Today is ${weekday} ${day} for the user (${zone}). Work out "today", "yesterday", "this week" and weekday names from it, and never ask for a date the user already gave that way.${monthNote(day)}`;
}

export const titleOf = (t: RegisteredTool, input: Record<string, unknown>) => {
  const head = t.description.split(/[.:(]/)[0].trim();
  const values = Object.values(input).filter((v) => (typeof v === "string" && !/^[0-9a-f-]{36}$/i.test(v)) || typeof v === "number").join(", ");
  return values ? `${head}: ${values}` : head;
};

async function load(db: Db, viewer: Viewer, id?: string) {
  return withTenant(db, viewer.tenantId, async (tx) => {
    const [row] = id
      ? await tx.execute(sql`select * from chat.conversation where id = ${id} and user_id = ${viewer.userId}`)
      : await tx.execute(sql`insert into chat.conversation (tenant_id, user_id) values (${viewer.tenantId}, ${viewer.userId}) returning *`);
    if (!row) throw new Error("conversation not found");
    return { id: row.id as string, messages: row.messages as Message[], pending: row.pending as PendingAction[], savedAt: id ? new Date(row.updated_at as string) : undefined };
  });
}

// The transcript is chat's own working state and the documented exemption from defineService
// (docs/architecture.md, "Every write"): owner-scoped, and each turn, card and decision is traced.
// Append-only: a turn runs for seconds, and a confirm or cancel may claim a card or add a note
// meanwhile. Rewriting the lists from the turn's stale copy would undo that (review round 2).
export const titleFrom = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 80);
const append = (db: Db, viewer: Viewer, id: string, add: { messages: Message[]; pending: PendingAction[]; title: string; pins?: Pin[] }) =>
  withTenant(db, viewer.tenantId, (tx) => tx.execute(sql`update chat.conversation set messages = messages || ${JSON.stringify(add.messages)}::jsonb,
    pending = pending || ${JSON.stringify(add.pending)}::jsonb, title = coalesce(title, ${add.title}), pins = coalesce(${add.pins ? JSON.stringify(add.pins) : null}::jsonb, pins),
    updated_at = now() where id = ${id} and user_id = ${viewer.userId}`));

/** Take action on an agent suggestion: amax speaks first. The context is saved as a hidden note ("Pinned context:", never
 * shown) so the next turn knows which suggestion the person means; the question is amax's own line. No model call. */
export async function askFirst(db: Db, viewer: Viewer, opts: { conversationId?: string; context: string; question: string }) {
  const convo = await load(db, viewer, opts.conversationId);
  await append(db, viewer, convo.id, { messages: [{ role: "user", content: [{ type: "text", text: `Pinned context: ${opts.context}` }] }, { role: "assistant", content: [{ type: "text", text: opts.question }] }],
    pending: [], title: titleFrom(opts.question) });
  return convo.id;
}

export const CARD_OPENED = "Fill in the card. Nothing is saved until you confirm.";
export type OpenedCard = { conversationId: string; reply: string; pending: PendingAction[] };
const asking = (a: PendingAction): PendingAction => (a.form?.ask ? { ...a, form: { ...a.form, ask: { ...a.form.ask, open: true } } } : a);
export const openCard = (db: Db, registry: Registry, viewer: Viewer, opts: { conversationId?: string; tool: string; text: string }): Promise<OpenedCard> =>
  withTrace(traceFor(viewer), async () => {
    const t = registry.toolsFor(viewer).find((x) => x.name === opts.tool && x.scope === "write" && x.card && x.draft);
    if (!t) throw new ToolError(`${opts.tool} can't be opened as a card`, "forbidden");
    const p = await proposeWrite(t, viewer, {});
    if ("refused" in p) throw new Error(p.refused.note);
    const action = asking(p.action);
    const reply = action.form?.ask?.lead ?? CARD_OPENED;
    const convo = await load(db, viewer, opts.conversationId);
    await append(db, viewer, convo.id, { messages: [{ role: "user", content: [{ type: "text", text: opts.text }] }, { role: "assistant", content: [{ type: "text", text: reply }] }],
      pending: [action], title: titleFrom(opts.text) });
    return { conversationId: convo.id, reply, pending: [action] };
  });

export type Answered = { conversationId: string; reply: string };
export const answerChip = (db: Db, registry: Registry, viewer: Viewer, opts: { conversationId?: string; tool: string; args: Record<string, string>; text: string }): Promise<Answered> =>
  withTrace(traceFor(viewer), async () => {
    const t = registry.toolsFor(viewer).find((x) => x.name === opts.tool && x.scope === "read");
    if (!t) throw new ToolError(`${opts.tool} can't answer here`, "forbidden");
    const reply = (await registry.call(viewer, t.name, opts.args, { source: "chat" }) as { reply?: unknown } | null)?.reply;
    if (typeof reply !== "string") throw new Error(`${opts.tool} gave no reply to show`);
    const convo = await load(db, viewer, opts.conversationId);
    await append(db, viewer, convo.id, { messages: [{ role: "user", content: [{ type: "text", text: opts.text }] }, { role: "assistant", content: [{ type: "text", text: reply }] }],
      pending: [], title: titleFrom(opts.text) });
    return { conversationId: convo.id, reply };
  });

// Each extracted value that appears in the user's words gets its field's colour (AC-3).
export function highlightsFor(text: string, pending: PendingAction[]): Highlight[] {
  const out: Highlight[] = [];
  for (const p of pending) {
    for (const [field, value] of Object.entries(p.input)) {
      const v = String(value);
      if (v.length < 2) continue;
      const at = text.toLowerCase().indexOf(v.toLowerCase());
      if (at >= 0) out.push({ text: text.slice(at, at + v.length), field, index: at });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

// 050: a turn, and later its cards' decisions, run under one trace acting as the user.
export const traceFor = (viewer: Viewer, traceId?: string) => ({ traceId, tenantId: viewer.tenantId, actor: `user:${viewer.userId}`, source: "chat" as const });

// The gateway hands write tools the input it validated, so a field the tool doesn't declare (a
// "value" the model made up, say) never reaches the card. A tool that takes a typed secret marks the
// card, which then asks the person for it in a masked field (047 AC-4).
// A tool's own card (070 amendment 2) words it from the stored record; one that fails keeps today's card.
async function pendingFor(t: RegisteredTool, viewer: Viewer, input: Record<string, unknown>): Promise<PendingAction> {
  const card = await t.card?.(viewer as never, input as never).catch((e: unknown) => void logError(`chat.card ${t.name}`, e));
  return { id: randomUUID(), tool: t.name, title: card?.title ?? titleOf(t, input), input, fields: Object.keys(input), createdAt: new Date().toISOString(), traceId: currentTrace()?.traceId,
    ...(card ? cardParts(card) : {}), ...(t.secretInput ? { secret: t.secretInput } : {}) };
}

const cardParts = (card: ToolCard) => ({ lines: card.lines, ...(card.look ? { look: card.look } : {}), ...(card.form ? { form: card.form } : {}) });

/**
 * 106: the card worded again from the input its form's edits made, so its title and receipt say what really ran. When the
 * tool's card can't be worded, the proposed lines and receipt are dropped, never kept: they describe the input before the edits.
 */
export async function rewordCard(t: RegisteredTool, viewer: Viewer, action: PendingAction, input: Record<string, unknown>): Promise<PendingAction> {
  const card = await t.card?.(viewer as never, input as never).catch((e: unknown) => void logError(`chat.card ${t.name}`, e));
  if (card) return { ...action, input, title: card.title, ...cardParts(card) };
  const { lines: _lines, look, ...rest } = action;
  const { done: _done, ...kept } = look ?? {};
  return { ...rest, input, title: titleOf(t, input), ...(look ? { look: kept } : {}) };
}

// An error from a write that was given a secret never carries it on, even if some layer echoed it.
function scrub(e: unknown, secret: string | undefined): unknown {
  if (!secret || !(e instanceof Error) || !`${e.message}${e.stack ?? ""}`.includes(secret)) return e;
  const clean = new Error(e.message.split(secret).join("••••"));
  return Object.assign(clean, { name: e.name, retryable: (e as { retryable?: unknown }).retryable, code: (e as { code?: unknown }).code });
}

export const AWAITING = { status: "awaiting_confirmation", note: "The user now sees a confirm card for this. Don't say it's done." };
const NOT_PROPOSED = { status: "not_proposed", note: "No confirm card was made: amax couldn't record the request. Tell the user it didn't go through and to try again shortly." };
const NO_FORM = { status: "not_proposed", note: "No confirm card was made: its fields couldn't be prepared. Tell the user it didn't go through and to try again shortly." };
// 043 AC-1: a card's write runs keyed to the tool's declared service, so a tool without one can't be
// made safe to confirm and never becomes a card.
const serviceNames = (t: RegisteredTool | undefined) => [t?.service ?? []].flat().map((s) => s.spec.name);
const UNDECLARED = { status: "not_proposed", note: "No confirm card was made: this change can't be confirmed in chat yet. Tell the user." };

// A write tool's own check at proposal time (053): its ToolError message goes to the model, and no
// card is made, so the person never types a value for a write that is bound to be refused.
async function proposeCheck(t: RegisteredTool, viewer: Viewer, input: Record<string, unknown>, draft = false) {
  try {
    await t.propose?.(viewer as never, input as never, draft ? { draft } : undefined);
    return null;
  } catch (e) {
    if (e instanceof ToolError && (e.code === "invalid_input" || e.code === "forbidden")) return { status: "not_proposed", note: `No confirm card was made: ${e.message.replace(/\.$/, "")}.` };
    throw e;
  }
}

/**
 * A write call made into a card, or the note that says why not (the model reads either). Shared by a single write call
 * and by each option of a choice card (076), so an option is checked exactly as a write call is.
 */
export type Proposed = { action: PendingAction } | { refused: { status: string; note: string } };
export async function proposeWrite(t: RegisteredTool, viewer: Viewer, input: Record<string, unknown>, choice?: Choice): Promise<Proposed> {
  if (!serviceNames(t).length) return { refused: UNDECLARED };
  const refused = await proposeCheck(t, viewer, input, Boolean(t.draft) && !choice);
  if (refused) return { refused };
  // The step comes first (053): a card is shown only once its pending step is in the trace, so a
  // step that can't be written means nothing was proposed, and the model is told exactly that.
  const action = { ...(await pendingFor(t, viewer, input)), ...(choice ? { choice } : {}) };
  // 106 final pass: an input only the looser draft accepts needs its card's fields, or the person could never complete it.
  if (t.draft && !action.form && !t.input.safeParse(input).success) return { refused: NO_FORM };
  if (!(await traceStep({ kind: "pending", tool: t.name, args: input, detail: { actionId: action.id, ...(choice ? { choice: choice.id } : {}) } }))) return { refused: NOT_PROPOSED };
  return { action };
}

/** One user message: answer with read tools, turn write calls into confirm cards. */
/** `page` (070 amendment 4): the page the user is on, as the host matched it; context for the model, never permission. */
export type TurnPage = { module: string; page: string; label: string; params: Record<string, string>; suggestions: { label: string; prompt: string }[] };
export const chatTurn = (db: Db, registry: Registry, viewer: Viewer, opts: { conversationId?: string; text: string; pins?: Pin[]; intent?: Intent; page?: TurnPage; rules?: string }): Promise<ChatTurn> =>
  withTrace(traceFor(viewer), () => runTurn(db, registry, viewer, opts));

async function runTurn(db: Db, registry: Registry, viewer: Viewer, opts: { conversationId?: string; text: string; pins?: Pin[]; intent?: Intent; page?: TurnPage; rules?: string }): Promise<ChatTurn> {
  const convo = await load(db, viewer, opts.conversationId);
  await traceStep({ kind: "turn", recordId: convo.id, detail: { pins: opts.pins?.length ?? 0, intent: opts.intent?.id ?? null } });
  const pending: PendingAction[] = [];
  let show: string | undefined;
  const files: FileRef[] = [];
  const tools: Tool[] = registry.toolsFor(viewer).map((t) => ({
    name: t.name,
    description: t.description,
    input: t.draft ?? t.input,
    sensitive: t.sensitive,
    run: async (input: Record<string, unknown>) => {
      if (t.scope !== "write") {
        const out = await registry.call(viewer, t.name, input, { source: "chat" });
        show = showOf(out) ?? show;
        const file = fileOf(out);
        if (file) files.push(file);
        return opts.rules ? compact(out) : out;
      }
      const p = await proposeWrite(t, viewer, input);
      if ("refused" in p) return p.refused;
      pending.push(p.action);
      return AWAITING;
    },
  }) as Tool);
  tools.push(choiceTool(registry, viewer, (a) => pending.push(a)));
  let answers: Answers | undefined;
  tools.push(answerTool((a) => { answers = a; }));
  const open = (convo.pending ?? []).filter((p) => !isExpired(p) && !p.secret);
  const changed: PendingAction[] = [];
  const dropped: string[] = [];
  if (open.length) tools.push(...cardTools(open, {
    edit: async (id, changes) => { const next = await editAction(db, registry, viewer, convo.id, id, changes); changed.push(next); return next; },
    drop: async (id) => { await cancelAction(db, viewer, convo.id, id); dropped.push(id); },
  }));

  // Pinned records are fetched with the user's own permissions and sent as quoted data (AC-4), each
  // under its label as it is now (059). A record, not text, so the gateway redacts its classified
  // fields like any other record.
  const resolved = await resolvePins(registry, viewer, opts.pins ?? [], convo.savedAt);
  const data: DataItem[] = [...(opts.page ? [{ label: "Current page", record: opts.page }] : []),
    ...resolved.map((r) => ({ label: r.pin.label, record: r.record, ...(r.tool ? { sensitive: r.tool.sensitive } : {}) }))];
  const pins = resolved.map((r) => r.pin);

  const intentNote = opts.intent
    ? `\n\nThe user started "${opts.intent.label}". Fill the ${opts.intent.tool} tool; required: ${opts.intent.required.join(", ")}. Questions to use when something is missing: ${opts.intent.fields.map((f) => `${f.name}: ${f.ask}`).join(" | ")}.`
    : "";
  const messages: Message[] = [...convo.messages, { role: "user", content: [{ type: "text", text: opts.text }] }];
  const result = await converse({ tenantId: viewer.tenantId, caller: `user:${viewer.userId}`, userId: viewer.userId, conversationId: convo.id, source: "chat", purpose: opts.intent ? `chat:${opts.intent.id}` : "chat" }, {
    instructions: INSTRUCTIONS + (await todayNote(db, viewer)) + (opts.rules ? `\n\n${withRocket(opts.rules)}` : "") + CHOICE_INSTRUCTIONS + ANSWER_INSTRUCTIONS + intentNote + openCardsNote(open),
    messages,
    tools,
    data,
  });
  await append(db, viewer, convo.id, { messages: result.messages.slice(convo.messages.length), pending, title: titleFrom(opts.text), pins });
  const kept = changed.filter((c) => !dropped.includes(c.id));
  return { conversationId: convo.id, reply: result.text.trim() || echoOf(kept, dropped.length), toolsRun: result.toolsRun.filter((n) => n !== CHOICE_TOOL && n !== ANSWER_TOOL && !pending.some((p) => p.tool === n)), pending, highlights: highlightsFor(opts.text, pending), pins, show, files, changed: kept, dropped,
    ...(answers && !pending.length ? { answers } : {}) };
}

/** What happened to a card: confirmed (the write ran), cancelled, failed for good, or unknown. */
export type Decision = "confirmed" | "cancelled" | "failed" | "unknown" | "expired";

/**
 * The card isn't pending: `decision` says what happened to it earlier (perhaps by a request whose
 * reply was lost), or is null when this conversation never had that action.
 */
export class NotPendingError extends Error {
  constructor(public decision: Decision | null) {
    super(decision ? `that action was already ${decision}` : "that action isn't in this conversation");
    this.name = "NotPendingError";
  }
}

/**
 * The write didn't complete. `retry`: nothing was written and the card is still there. `failed`: it
 * can't succeed, the card is closed. `unknown`: whether it was done can't be told, the card is closed
 * and the user is asked to check before trying again (never a blind retry).
 */
export class ActionFailedError extends Error {
  constructor(message: string, public kind: "retry" | "failed" | "unknown", public field?: string) {
    super(message);
    this.name = "ActionFailedError";
  }
}

// Each card's write runs under its own idempotency key (core/idempotency.ts has the contract). The
// stored outcome is checked first; the tool must make exactly one service write; an error is
// resolved by reading the key back, so a write that committed is reported as done, never retried;
// cancel claims the same key, so cancel and confirm can't both win (review rounds 7 and 8).
const keyOf = (actionId: string) => `chat:${actionId}`;

async function card(db: Db, viewer: Viewer, conversationId: string, actionId: string) {
  const [row] = await withTenant(db, viewer.tenantId, (tx) => tx.execute(sql`select pending, decided from chat.conversation where id = ${conversationId} and user_id = ${viewer.userId}`));
  if (!row) throw new Error("conversation not found");
  const action = (row.pending as PendingAction[]).find((p) => p.id === actionId);
  if (!action) throw new NotPendingError((row.decided as Record<string, Decision>)[actionId] ?? null);
  return action;
}

// Records the decision once: takes the card out of pending (if it's still there) and adds a note.
// An unknown outcome also replaces a cancel that lost the race: a card that may have been written
// never reads "Cancelled. Nothing was changed." (043 AC-3).
async function settle(tx: Tx, viewer: Viewer, conversationId: string, action: PendingAction, decision: Decision, text: string) {
  const [row] = await tx.execute(sql`select pending, decided from chat.conversation where id = ${conversationId} and user_id = ${viewer.userId} for update`);
  const pending = (row?.pending ?? []) as PendingAction[];
  const overCancel = decision === "unknown" && (row?.decided as Record<string, Decision> | undefined)?.[action.id] === "cancelled";
  if (!pending.some((p) => p.id === action.id) && !overCancel) return;
  await tx.execute(sql`update chat.conversation set pending = ${JSON.stringify(pending.filter((p) => p.id !== action.id))}::jsonb,
    decided = decided || ${JSON.stringify({ [action.id]: decision })}::jsonb,
    messages = messages || ${JSON.stringify([{ role: "user", content: [{ type: "text", text }] }])}::jsonb, updated_at = now() where id = ${conversationId}`);
}

const settleNow = (db: Db, viewer: Viewer, conversationId: string, action: PendingAction, decision: Decision, text: string) =>
  withTenant(db, viewer.tenantId, (tx) => settle(tx, viewer, conversationId, action, decision, text));

const UNKNOWN = "I can't tell whether this was done. Check the record before trying again.";

// A card can be confirmed for CARD_DAYS. Its idempotency record lives KEY_DAYS from the attempt, so
// while a card can still be confirmed, the record of any earlier attempt still exists: a pruned
// record can never be mistaken for "never written" (review round 9).
// Fail closed: a card without a readable createdAt counts as expired (migration 0015 backfilled the
// cards stored before it). Once expired, a missing record can mean "never confirmed" or "confirmed,
// record pruned", so an expired card never claims nothing happened (review rounds 9 and 10).
export const CARD_DAYS = KEY_DAYS - 1;
export const isExpired = (a: PendingAction, now = Date.now()) => {
  const at = Date.parse(a.createdAt ?? "");
  return Number.isNaN(at) || now - at > CARD_DAYS * 86_400_000;
};
const expire = async (db: Db, viewer: Viewer, conversationId: string, action: PendingAction) => {
  await settleNow(db, viewer, conversationId, action, "expired", `(The request "${action.title}" expired. If it was confirmed earlier, check the record before asking again.)`);
  return new NotPendingError("expired");
};

// What the conversation records about a write: the record's key, never the result itself, which
// may hold classified fields and is read back by the model (review round 9).
const doneNote = (title: string, result: unknown) => {
  const key = (result as { key?: unknown } | null)?.key;
  return `(I confirmed "${title}".${typeof key === "string" ? ` Record: ${key}.` : ""})`;
};

// The decided step says what the person chose and what came of it: `run` just before the write runs
// (so the timeline reads decided, then the tool call), otherwise why it didn't run. The trace is
// immutable, so a confirm that never took effect must never read as a plain confirm (052 review).
// A cancel is recorded once it has taken effect. Every decided step is best-effort except `run`
// (traceStepOrFail): it is written before the write, so a write never runs untraced (053).
export type ConfirmOutcome = "run" | "already_done" | "already_cancelled" | "expired" | "needs_secret" | "not_chosen" | "needs_answer" | "needs_edits";
const decidedStep = (action: PendingAction, decision: "confirmed" | "cancelled", outcome?: ConfirmOutcome) => {
  const step = { kind: "decided" as const, tool: action.tool, detail: { actionId: action.id, decision, ...(outcome ? { outcome } : {}) } };
  return outcome === "run" ? traceStepOrFail(step) : traceStep(step);
};
const inTrace = <T>(viewer: Viewer, action: PendingAction, fn: () => Promise<T>) => withTrace(traceFor(viewer, action.traceId), fn);

/** "Add it": run the pending write as the user, source chat (AC-3), at most once per card. */
/** `answer` (076 amendment 1): the value typed on a choice card for its `ask` field. */
/** `edits` (106): the values of the card's form fields as the person left them. */
type ConfirmOpts = { secret?: string; answer?: string; edits?: Edits };
export async function confirmAction(db: Db, registry: Registry, viewer: Viewer, conversationId: string, actionId: string, opts: ConfirmOpts = {}) {
  const action = await card(db, viewer, conversationId, actionId);
  return inTrace(viewer, action, () => confirmCard(db, registry, viewer, conversationId, action, opts));
}

/** 106: a form field's check while it is edited: the tool's schema, then its own propose check, nothing written. */
export async function checkCardEdits(db: Db, registry: Registry, viewer: Viewer, conversationId: string, actionId: string, edits: Edits): Promise<FieldCheck> {
  const action = await card(db, viewer, conversationId, actionId);
  const tool = registry.toolsFor(viewer).find((t) => t.name === action.tool);
  if (!action.form || !tool) return { message: "This card has no fields to check." };
  const input = withEdits(action.form, action.input, edits);
  const warn = await tool.warn?.(viewer as never, input as never);
  const warned = warn ? { warn } : {};
  const checked = await checkInput(tool, viewer, input, true);
  if ("refused" in checked) return { ...checked.refused, ...warned };
  const note = await tool.note?.(viewer as never, checked.value as never);
  return { ...(note ? { note } : {}), ...warned };
}

async function confirmCard(db: Db, registry: Registry, viewer: Viewer, conversationId: string, action: PendingAction, opts: ConfirmOpts) {
  const actionId = action.id;
  const key = keyOf(actionId);
  const by = viewer.userId;
  const done = async (result: unknown, line?: string): Promise<Done> => {
    await settleNow(db, viewer, conversationId, action, "confirmed", `${doneNote(action.title, result)}${line ? ` ${line}` : ""}`);
    return { action, result, ...(line ? { line } : {}) };
  };
  const cancelled = async () => {
    await settleNow(db, viewer, conversationId, action, "cancelled", `(I cancelled "${action.title}".)`);
    return new NotPendingError("cancelled");
  };
  const unknown = async (why: string) => {
    await settleNow(db, viewer, conversationId, action, "unknown", `(I tried "${action.title}" but ${why}; check before trying again.)`);
    return new ActionFailedError(UNKNOWN, "unknown");
  };
  // 1. An earlier attempt's outcome comes first (its reply may have been lost). The one lookup: the
  // service itself only meets a record a concurrent attempt settled, and throws it (043 AC-4).
  const known = await lookupKey(db, viewer.tenantId, key, by);
  const decide = (outcome: ConfirmOutcome) => decidedStep(action, "confirmed", outcome);
  if (known && "cancelled" in known) {
    await decide("already_cancelled");
    throw await cancelled();
  }
  if (known) {
    await decide("already_done");
    return done(known.done);
  }
  if (isExpired(action)) {
    await decide("expired");
    throw await expire(db, viewer, conversationId, action);
  }
  // 2. Run the tool, keyed to its declared service: it makes exactly that one write or none (043 AC-1).
  if (action.secret && !opts.secret) {
    await decide("needs_secret");
    throw new ActionFailedError(`type the ${action.secret.label.toLowerCase()} first`, "retry");
  }
  const service = serviceNames(registry.all.find((t) => t.name === action.tool));
  if (!service.length) {
    await settleNow(db, viewer, conversationId, action, "failed", `(I couldn't run "${action.title}": it can't be confirmed in chat.)`);
    throw new ActionFailedError("this change can't be confirmed in chat", "failed");
  }
  const formed = action.form ? await formInput(registry, viewer, action, opts.edits, () => decide("needs_edits")) : null;
  if (formed) action = formed.action;
  const input = formed ?? await withAnswer(registry, viewer, action, opts.answer, () => decide("needs_answer"));
  if ("failed" in input) {
    await settleNow(db, viewer, conversationId, action, "failed", `(I couldn't send "${action.title}": ${input.failed})`);
    throw new ActionFailedError(input.failed, "failed");
  }
  if (action.choice && !(await claimChoice(db, viewer, conversationId, action))) {
    await decide("not_chosen");
    throw await cancelled();
  }
  await decide("run");
  const raw = await withIdempotency(key, () => registry.call(viewer, action.tool, input.value, { source: "chat", secret: action.secret ? opts.secret : undefined }), { service, by });
  const run = raw.ok ? raw : { ...raw, error: scrub(raw.error, opts.secret) };
  if (run.writes > 1) throw await unknown("it made more than one change");
  if (run.ok) {
    if (run.writes === 1 && run.nested === 0) return done(run.value, await doneLineOf(registry, viewer, action.tool, input.value, run.value));
    throw await unknown(run.writes === 1 ? "part of it may not have finished" : "couldn't confirm what it changed");
  }
  return failedRun(db, viewer, conversationId, action, run, { done, cancelled, unknown });
}

async function doneLineOf(registry: Registry, viewer: Viewer, name: string, input: unknown, result: unknown) {
  try {
    return await registry.all.find((t) => t.name === name)?.doneLine?.(viewer as never, input as never, result);
  } catch (e) {
    logError(`chat.done ${name}`, e);
    return undefined;
  }
}

type Done = { action: PendingAction; result: unknown; line?: string };
type Endings = { done: (result: unknown) => Promise<Done>; cancelled: () => Promise<NotPendingError>; unknown: (why: string) => Promise<ActionFailedError> };

// 3. It threw. Fail closed (043 AC-3): a stored outcome decides first; a retry is offered only when the
// declared service was reached once, wrote nothing nested, and its key holds no outcome; a refusal
// before anything ran (the registry's check, an undeclared service) is failed; anything else is unknown.
async function failedRun(db: Db, viewer: Viewer, conversationId: string, action: PendingAction, run: Extract<KeyedRun<unknown>, { ok: false }>, end: Endings) {
  const key = keyOf(action.id);
  const thrown = keyedOutcome(run.error);
  if (thrown instanceof CancelledByKeyError) throw await end.cancelled();
  if (thrown instanceof ReplayedError) {
    if (thrown.key === key) return end.done(thrown.replay);
    throw await end.unknown("part of it had already been done");
  }
  const after = await lookupKey(db, viewer.tenantId, key, viewer.userId);
  if (after && "done" in after) return end.done(after.done);
  if (after) throw await end.cancelled();
  if (run.nested > 0) throw await end.unknown("part of it may have been done");
  const message = run.error instanceof Error ? run.error.message : String(run.error);
  const refusedBeforeRun = run.writes === 0 && (run.error instanceof ToolError || run.error instanceof UndeclaredWriteError);
  if (run.writes === 0 && !refusedBeforeRun) throw await end.unknown("couldn't confirm what it changed");
  if (run.writes === 1 && retryable(run.error)) throw new ActionFailedError(message, "retry");
  // The note is read back by the model: the failure kind and a reference, never the message (final review).
  await settleNow(db, viewer, conversationId, action, "failed", `(I tried "${action.title}" but ${toolFailure(action.tool, run.error, logError(`chat.confirm ${action.tool}`, run.error))})`);
  throw new ActionFailedError(message, "failed");
}

// 106: a form card's edits join its input here, only for its declared fields, and the whole input is checked again (schema,
// then the tool's propose check). A refusal keeps the card open (retry) with the field it is about; the card is worded
// again from the input that runs, so its receipt names what was really written.
async function formInput(registry: Registry, viewer: Viewer, action: PendingAction, edits: Edits | undefined, refuse: () => Promise<unknown>) {
  const tool = registry.all.find((t) => t.name === action.tool)!;
  const checked = await checkInput(tool, viewer, withEdits(action.form!, action.input, edits));
  if ("refused" in checked) {
    await refuse();
    throw new ActionFailedError(checked.refused.message ?? "check the fields", "retry", checked.refused.field);
  }
  return { value: checked.value, action: await rewordCard(tool, viewer, action, checked.value) };
}

// 076 amendment 1: a choice card's typed value joins the chosen option's input here, and only here. The full input is
// checked again (schema, then the tool's own propose check) before any other option is touched or anything runs: a
// missing or invalid value keeps the card open (retry), and a check that now refuses closes it (failed).
async function withAnswer(registry: Registry, viewer: Viewer, action: PendingAction, answer: string | undefined, refuse: () => Promise<unknown>): Promise<{ value: Record<string, unknown> } | { failed: string }> {
  const ask = action.choice?.ask;
  if (!ask) return { value: action.input };
  const typed = answer?.trim();
  const tool = registry.all.find((t) => t.name === action.tool);
  const parsed = typed ? tool?.input.safeParse({ ...action.input, [ask.field]: typed }) : undefined;
  if (!parsed?.success) {
    await refuse();
    const why = parsed?.error.issues[0]?.message;
    throw new ActionFailedError(typed && why ? `check your answer to "${ask.label}": ${why}` : `answer "${ask.label}" first`, "retry");
  }
  const value = parsed.data as Record<string, unknown>;
  const refused = await proposeCheck(tool!, viewer, value);
  return refused ? { failed: refused.note.replace("No confirm card was made: ", "") } : { value };
}

// 076: an option of a choice card runs only if no other option has. Before it runs, every other option's key is claimed
// as cancelled (claimKey waits for one in flight), so two options can never both write; one that already ran or is
// running means this one lost. The options not chosen are recorded as cancelled with a note that says so.
const others = (pending: PendingAction[], action: PendingAction) => pending.filter((p) => p.choice?.id === action.choice?.id && p.id !== action.id);
/** Exported for its decision table test (073 review round 4); confirmCard is its only caller. */
export async function claimChoice(db: Db, viewer: Viewer, conversationId: string, action: PendingAction) {
  return withTenant(db, viewer.tenantId, async (tx) => {
    const [row] = await tx.execute(sql`select pending, decided from chat.conversation where id = ${conversationId} and user_id = ${viewer.userId} for update`);
    const pending = (row?.pending ?? []) as PendingAction[];
    // 073 review rounds 1, 3 and 4: under the card's lock, an option no longer pending has lost only if it was recorded as
    // cancelled (a sibling won). Any other own decision (confirmed, unknown, failed, expired: the same option tried
    // before) goes on, so its own key reports what really happened; nothing settles over it as "not chosen".
    if (!pending.some((p) => p.id === action.id)) return ((row?.decided ?? {}) as Record<string, string>)[action.id] !== "cancelled";
    const rest = others(pending, action);
    for (const o of rest) {
      // A claim that fails (a database error) surfaces as an error, never as "another option already ran" (B3).
      const prior = await claimKey(tx, viewer.tenantId, keyOf(o.id), { cancelled: true }, viewer.userId);
      if (prior && !("cancelled" in prior)) return false;
    }
    for (const o of rest) await settle(tx, viewer, conversationId, o, "cancelled", `(Not chosen: "${o.title}".)`);
    return true;
  });
}

/** "Cancel": nothing is written. Cancelling twice is fine; a card that was already decided otherwise throws NotPendingError. */
export async function cancelAction(db: Db, viewer: Viewer, conversationId: string, actionId: string) {
  const action = await card(db, viewer, conversationId, actionId).catch((e) => {
    if (e instanceof NotPendingError && e.decision === "cancelled") return null;
    throw e;
  });
  if (!action) return;
  // 076: cancelling a choice card cancels every option on it.
  const group = action.choice ? [action, ...others(await pendingOf(db, viewer, conversationId), action)] : [action];
  await inTrace(viewer, action, async () => {
    for (const a of group) {
      // Another option settled meanwhile (say, confirmed in another tab) is left as it is; this card's own outcome still throws.
      const ok = await cancelCard(db, viewer, conversationId, a).then(() => true, (e) => { if (a === action) throw e; return false; });
      if (ok) await decidedStep(a, "cancelled");
    }
  });
}

const pendingOf = async (db: Db, viewer: Viewer, conversationId: string) => {
  const [row] = await withTenant(db, viewer.tenantId, (tx) => tx.execute(sql`select pending from chat.conversation where id = ${conversationId} and user_id = ${viewer.userId}`));
  return (row?.pending ?? []) as PendingAction[];
};

async function cancelCard(db: Db, viewer: Viewer, conversationId: string, action: PendingAction) {
  const actionId = action.id;
  // The same expiry rule as confirm: past it, the key may have been pruned, so claiming it as
  // cancelled could hide a write that happened (review round 10).
  if (isExpired(action)) {
    const known = await lookupKey(db, viewer.tenantId, keyOf(actionId), viewer.userId);
    if (known && "done" in known) {
      await settleNow(db, viewer, conversationId, action, "confirmed", doneNote(action.title, known.done));
      throw new NotPendingError("confirmed");
    }
    throw await expire(db, viewer, conversationId, action);
  }
  const prior = await withTenant(db, viewer.tenantId, async (tx) => {
    const prior = await claimKey(tx, viewer.tenantId, keyOf(actionId), { cancelled: true }, viewer.userId);
    if (!prior || "cancelled" in prior) await settle(tx, viewer, conversationId, action, "cancelled", `(I cancelled "${action.title}".)`);
    return prior;
  });
  if (prior && "done" in prior) {
    // The write had already run (its reply may have been lost): record it as done.
    await settleNow(db, viewer, conversationId, action, "confirmed", doneNote(action.title, prior.done));
    throw new NotPendingError("confirmed");
  }
}
