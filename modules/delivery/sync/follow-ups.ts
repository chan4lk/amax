import { SEVERITIES, type Severity } from "./review-limits";

export type { Severity };
export type FollowUp = { fp: string | null; severity: Severity; class: string | null; file: string | null; message: string; ticked: boolean };

const ITEM = /^- (?:\[([ xX])\] )?\[([^\]]+)\]\s*([\s\S]*)$/;
const FILE = /^`([^`]+)`[,;:]?\s*/;
const SEVERITY = new RegExp(`\\b(${SEVERITIES.join("|")})\\b`, "i");
const STATUS = /\(\s*(?:rounds?|final pass|pass)\b[^)]*\)/gi;

const items = (text: string) => text.replace(/\r/g, "").split(/\n(?=- |#|\n)/).map((x) => x.trim()).filter((x) => x.startsWith("- "));

function parseItem(item: string): FollowUp | null {
  const [, tick, tag, rest] = item.match(ITEM) ?? [];
  const severity = tag?.match(SEVERITY)?.[1].toLowerCase() as Severity | undefined;
  if (!severity) return null;
  const file = rest.match(FILE)?.[1].replace(/:\d+(?:-\d+)?$/, "") ?? null;
  return {
    fp: rest.match(/\bfp:([0-9a-f]+)/)?.[1] ?? null, class: rest.match(/\bclass:([\w-]+)/)?.[1] ?? null, severity, file,
    message: rest.replace(FILE, "").replace(STATUS, " "), ticked: tick?.toLowerCase() === "x",
  };
}

export const readFollowUps = (text: string) => items(text).map(parseItem).filter((x) => x !== null);
