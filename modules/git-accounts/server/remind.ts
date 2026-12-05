import { z } from "zod";
import { viewerOf, type Viewer } from "@amax/auth";
import type { ToolCard } from "@amax/core";
import { defineService } from "@amax/core/server";
import { EVENTS } from "../contracts";
import { REMIND } from "./context";
import { appReady, missingFor, NOT_READY, whoIsMissing, type MissingAnswer } from "./missing";

export const remindInput = z.object({ personId: z.uuid(), message: z.string().max(500).optional() });

const refuse = (message: string) => Object.assign(new Error(message), { retryable: false, code: "not_found" });

/** Final pass: a check that couldn't run refuses with its reason, never as "they connected". */
const pick = (a: MissingAnswer, personId: string) => {
  if (!a.ran) throw refuse(a.reason);
  return a.people.find((m) => m.personId === personId);
};

/** 164 AC-6: a reminder goes only to someone whose alert the sender sees, so the scope is the alert's own. */
/** Review round 1: the card shows the message that is sent: trimmed, or the default when blank. */
export const messageOf = (a: { message?: string }) => a.message?.trim() || "Connect GitHub so your commits and proposals are credited to you.";

export const remindConnect = defineService({
  name: "git-accounts.github.remind", action: REMIND, resource: "hr.person", input: remindInput,
  async run(tx, input, ctx) {
    const v = viewerOf(ctx);
    if (!v || !(await appReady(v))) throw refuse(NOT_READY);
    const person = pick(await missingFor(tx, v), input.personId);
    if (!person) throw refuse("That person isn't waiting on GitHub for you: they connected, or they aren't on your projects");
    const message = messageOf(input);
    return { result: { reminded: person.name }, resourceId: person.personId, after: { reminded: person.personId },
      events: [{ name: EVENTS.remind, payload: { userId: person.userId, by: ctx.actor.id, message } }] };
  },
});

/** 164 AC-6: the confirm card names who is reminded and what they're asked. */
export const remindCard = async (v: Viewer, a: z.infer<typeof remindInput>): Promise<ToolCard> => {
  const person = pick(await whoIsMissing(v), a.personId);
  if (!person) throw refuse("That person isn't waiting on GitHub for you");
  return { title: `Remind ${person.name} to connect GitHub`, lines: [{ label: "Sends", value: "a reminder to their bell and chosen channels" }, { label: "Message", value: messageOf(a) }],
    look: { kind: "Git accounts", confirm: "Send reminder", done: `Reminded ${person.name}` } };
};
