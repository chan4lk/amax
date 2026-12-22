const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export const matchesAnywhere = (label: string, query: string) => label.toLowerCase().includes(query.trim().toLowerCase());

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

export function closeTo(typed: string, existing: string): boolean {
  const a = plain(typed), b = plain(existing);
  if (!a || !b) return false;
  if (a === b) return true;
  if (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a))) return true;
  return distance(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) / 5));
}

export const closestOf = (typed: string, labels: string[]) => labels.find((l) => closeTo(typed, l));
