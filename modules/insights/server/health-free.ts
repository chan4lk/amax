export const lookBackDays = (today: string, days: number, add: (d: string, n: number) => string) => {
  const out: string[] = [];
  for (let d = today; d >= add(today, -days); d = add(d, -7)) out.push(d);
  return out;
};

type Staff = { id: string; joinedOn: string | null; leftOn: string | null };
type Total = { personId: string; month: string; percent: number };

const here = (p: Staff, m: string) => (!p.joinedOn || p.joinedOn.slice(0, 7) <= m) && (!p.leftOn || p.leftOn.slice(0, 7) >= m);

export function freeByMonth(staff: Staff[], totals: Total[], months: string[], capacity: (id: string, month: string) => number = () => 100): (number | null)[] {
  const used = (id: string, m: string) => totals.filter((t) => t.personId === id && t.month.slice(0, 7) === m).reduce((n, t) => n + t.percent, 0);
  return months.map((m) => (totals.some((t) => t.month.slice(0, 7) === m)
    ? Math.round(staff.filter((p) => here(p, m)).reduce((n, p) => n + Math.max(0, capacity(p.id, m) - used(p.id, m)), 0) / 10) / 10
    : null));
}
