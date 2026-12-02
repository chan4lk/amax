import type { Horizon } from "../contracts";

export type State = "ok" | "hidden" | "off";
export type Level = "bad" | "warn" | "ok";
export type Part = "delivery" | "money" | "utilisation" | "over" | "timesheets" | "certifications" | "spare" | "attention" | "coming";

export type ProjectRow = { id: string; name: string; percent: number; late: number | null; goLive: string; level: Level; stale: boolean };
export type Delivery = { state: State; rows: ProjectRow[]; onTrack: number; tight: number; behind: number; stale: number };
export type Money = { state: State; ready: { currency: string; total: number }[]; books: { currency: string; value: number; invoiced: number }[] };
export type Stat = { key: Part; label: string; value: string; sub: string; bad: boolean };
export type Attention = { id: string; part: Part; level: Level; text: string; detail: string };
export type PinTarget = { tool: string; args: Record<string, string> };
export type Coming = { id: string; part: Part; on: string; text: string; detail: string; pin: PinTarget };
export type Deal = { id: string; number: string; title: string; client: string; month: string; close: string; chance: number; days: number | null; competing: string | null };
export type Spare = { state: State; months: string[]; spare: (number | null)[]; pipeline: string | null; deals: Deal[] };

export type Health = {
  today: string;
  horizon: Horizon;
  scope: "all" | "mine";
  projects: number;
  delivery: Delivery;
  money: Money;
  stats: Stat[];
  spare: Spare;
  attention: Attention[];
  coming: Coming[];
  notes: string[];
};
