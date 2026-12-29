import { createHash } from "node:crypto";
import { LIMITS } from "./review-limits";

const KEY_LENGTH = 80;
const flat = (text: string) => text.replace(/```[\s\S]*?```/g, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/\s+/g, " ").replace(/^\s*\[design\]\s*/i, "").trim();

export function shortText(message: string) {
  const plain = flat(message);
  const [first = "", second] = plain.split(/(?<=[.!?])\s+(?=[A-Z`"'(])/);
  const both = second && !/^Fix:/i.test(second) ? `${first} ${second}` : first;
  const text = both.length <= LIMITS.text ? both : first;
  if (!text) return "The review gave no description.";
  return text.length <= LIMITS.text ? text : `${text.slice(0, LIMITS.text - 1).replace(/\s+\S*$/, "")}…`;
}

export const textKey = (file: string | null, message: string) => `${file ?? ""}|${flat(message).toLowerCase().slice(0, KEY_LENGTH)}`;

export const textFingerprint = (key: string) => `text-${createHash("sha256").update(key).digest("hex").slice(0, 12)}`;
