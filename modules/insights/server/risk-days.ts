import { addDays } from "./days";

export const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
export const gap = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
export const weekdays = (from: string, to: string) => {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) n++;
  return n;
};
export const windowEnd = (today: string, days: number, goLive: string | null) => {
  const end = addDays(today, days);
  return goLive && goLive < end ? goLive : end;
};

export const personMonths = (plan: { personId: string; month: string; percent: number }[]) => {
  const rows = new Map<string, { id: string; month: string; percent: number }>();
  for (const a of plan) { const k = `${a.personId}|${a.month}`; rows.set(k, { id: a.personId, month: a.month, percent: (rows.get(k)?.percent ?? 0) + a.percent }); }
  return [...rows.values()];
};
