import type { Viewer } from "@amax/auth";
import { Card, EmptyState } from "@amax/ui";
import type { DirectoryRow } from "../server/queries";
import "./hr.css";

const COUNTRY: Record<string, string> = { LK: "Sri Lanka", AU: "Australia" };
export const countryName = (code: string, fallback = code) => COUNTRY[code] ?? fallback;

export const needViewer = (viewer: unknown) => (viewer as Viewer | null) ?? null;
export const SignInFirst = () => (
  <Card><EmptyState icon="user" title="Sign in to see people" hint="The directory and person records come from the database once you're signed in." /></Card>
);

export const longDate = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "–");
export const shortDate = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "–");
export const monthYear = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : "–");

/** Avatar gradient a1–a4, stable per person. */
export const avClass = (name: string) => `a${([...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 4) + 1}`;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export const JOINED_DAYS = 30;

export function reviewOf(p: DirectoryRow, today: string): "due" | "overdue" | null {
  if (p.status === "left" || !p.probationEnds) return null;
  if (p.probationEnds < today) return "overdue";
  return p.probationEnds.slice(0, 7) === today.slice(0, 7) ? "due" : null;
}

export function statusChip(p: DirectoryRow, today: string): [string, string] {
  if (p.status === "joining") return ["agent", `Joining ${shortDate(p.joinedOn)}`];
  if (p.status === "left") return ["bad", `Left ${shortDate(p.leftOn)}`];
  const ends = p.probationEnds;
  const review = reviewOf(p, today);
  if (review === "overdue") return ["bad", "Probation review overdue"];
  if (review === "due") return ["warn", `Probation ends on ${shortDate(ends)}`];
  const joined = p.joinedOn !== null && daysBetween(p.joinedOn, today) <= JOINED_DAYS;
  if (joined) return ["good", ends ? "Joined, probation" : `Joined ${shortDate(p.joinedOn)}`];
  return ends ? ["agent", "On probation"] : ["good", "Active"];
}

export const todayLabel = (p: DirectoryRow) => (p.status === "joining" ? "Onboarding" : p.status === "left" ? "–" : "Working");
