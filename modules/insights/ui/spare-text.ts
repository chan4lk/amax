import type { Deal } from "../server/health-types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const long = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];
export const day = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${Number(iso.slice(8, 10))}`;
export const fmt = (n: number) => String(Math.round(n * 10) / 10);
export const tone = (chance: number) => (chance >= 70 ? "var(--mint)" : chance >= 40 ? "var(--amber)" : "var(--coral)");

const WORKING_DAYS = 21;

export function hint(month: string, free: number, deals: Deal[]) {
  if (!deals.length) return `No new work is due to start in ${month}. Use the ${fmt(free)} free for training, internal projects, or help on a deal that is still open.`;
  const d = [...deals].sort((a, b) => b.chance - a.chance)[0];
  const need = d.days ? Math.round((d.days / WORKING_DAYS) * 10) / 10 : null;
  const size = need === null ? "" : free >= need ? ` It needs about ${fmt(need)} people for a month, so you have enough to start.` : ` It needs about ${fmt(need)} people for a month and only ${fmt(free)} are free: plan a phased start, borrow people, or hire.`;
  if (d.chance >= 70) return `${d.title} is likely to be won. Pick who would start it now.${size}`;
  if (d.chance >= 40) return `${d.title} could go either way. Name who would start it, so you can move fast if it is won.${size}`;
  return `${d.title} is only a ${d.chance}% chance. Keep the free people on other work for now.${size}`;
}
