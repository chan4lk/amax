import type { Viewer } from "@amax/auth";
import { countryName } from "../ui/parts";
import type { AddPerson } from "./add-person-card";
import { peopleStats, type PeopleStats } from "./stats";

type Added = { status?: string };
type Joined = { name: string; joinedOn: string; department: string; onProbation?: string };

const day = (iso: string, month: "short" | "long" = "short") => new Date(`${iso}T00:00:00Z`).toLocaleString("en-US", { month, ...(month === "short" ? { day: "numeric" } : {}), timeZone: "UTC" });

export function figuresLine(s: PeopleStats, p: Joined) {
  const regions = s.byEntity.map((e) => `${e.n} ${countryName(e.country, e.name)}`).join(", ");
  const [y, m] = [Number(p.joinedOn.slice(0, 4)), Number(p.joinedOn.slice(5, 7)) - 1];
  const thisYear = y === Number(s.day.slice(0, 4)) && m < s.months.length;
  const thisQuarter = thisYear && Math.floor(m / 3) === Math.floor((s.months.length - 1) / 3);
  const dept = s.departments.find((d) => d.name.toLowerCase() === p.department.toLowerCase());
  return [`${p.name} added. Headcount is now ${s.headcount} (${regions}).`,
    thisQuarter ? `Joiners this quarter: ${s.quarter.joined}.` : "",
    p.onProbation === "yes" ? `On probation: ${s.probation.open}.` : "",
    dept ? `${dept.name}: ${dept.n}.` : "",
    thisYear ? `Joiners in ${day(p.joinedOn, "long")}: ${s.joiners[m]}.` : ""].filter(Boolean).join(" ");
}

export const joiningLine = (p: Joined) => `${p.name} joins on ${day(p.joinedOn)}. They're shown as joining soon and will be counted in Headcount from that date.`;

export async function addPersonDone(v: Viewer, a: AddPerson, result: unknown) {
  const added = result as Added & { joinedOn?: string };
  if (!added.joinedOn) return undefined;
  const p = { name: a.name, department: a.department, onProbation: a.onProbation, joinedOn: added.joinedOn };
  return added.status === "joining" ? joiningLine(p) : figuresLine(await peopleStats(v), p);
}
