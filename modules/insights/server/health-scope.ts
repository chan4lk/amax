import type { Viewer } from "@amax/auth";
import { shiftMonth } from "./days";

export const wide = (v: Viewer) => v.actualRoles.includes("Admin") || !v.managedProjects.length;

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export const horizonMonths = (today: string, horizon: "90d" | "12m") =>
  Array.from({ length: horizon === "90d" ? 3 : 12 }, (_, i) => shiftMonth(today.slice(0, 7), i));
export const grouped = (n: number) => Math.round(n).toLocaleString("en-US");
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
