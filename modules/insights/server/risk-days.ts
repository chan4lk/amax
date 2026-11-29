import { addDays } from "./days";

export const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
export const one = (n: number) => String(Math.round(n * 10) / 10);
export const gap = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
export const weekdays = (from: string, to: string) => {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) n++;
  return n;
};
