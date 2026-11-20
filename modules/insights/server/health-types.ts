import type { Horizon } from "../contracts";

export type State = "ok" | "hidden" | "off";
export type Flag = "behind" | "over" | null;
export type Level = "bad" | "warn" | "ok";
export type Part = "delivery" | "money" | "utilisation" | "over" | "timesheets" | "certifications" | "spare" | "attention" | "coming";

export type ProjectRow = { id: string; name: string; planned: number; logged: number; drift: number; flag: Flag };
export type Delivery = { state: State; rows: ProjectRow[]; onPlan: number; behind: number; over: number };
export type Money = { state: State; ready: { currency: string; total: number }[]; books: { currency: string; value: number; invoiced: number }[] };
export type Stat = { key: Part; label: string; value: string; sub: string; bad: boolean };
export type Attention = { id: string; part: Part; level: Level; text: string; detail: string };
export type Coming = { id: string; part: Part; on: string; text: string; detail: string };
export type Spare = { state: State; months: string[]; spare: number[]; pipeline: string | null };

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
