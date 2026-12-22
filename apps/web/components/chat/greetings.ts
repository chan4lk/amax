export type Group = "morning" | "afternoon" | "evening" | "reopen";
export type Pair = { id: string; text: string; emoji: string; sub: string };
type Seen = { seen: boolean; last?: string };
export type Store = { get: () => Seen; set: (s: Seen) => void };

const TABLE: Record<Group, [string, string, string][]> = {
  morning: [
    ["Good morning, {name}!", "☀️", "Ready to make today productive?"],
    ["Rise and shine, {name}!", "👋", "Let's get things moving!"],
    ["Morning, {name}!", "☕", "What's first on your list today?"],
    ["Hello, {name}!", "🌤️", "Let's start the day on the right foot."],
    ["Good morning, {name}!", "👋", "What can I take off your plate this morning?"],
  ],
  afternoon: [
    ["Hey {name}!", "👋", "What shall we work on today?"],
    ["Good afternoon, {name}!", "😊", "How can I make your afternoon easier?"],
    ["Hi {name}!", "🌿", "How's your day going so far?"],
    ["Good afternoon, {name}!", "☀️", "Let's keep the day moving."],
    ["Hi {name}!", "💜", "What's next on your list?"],
  ],
  evening: [
    ["Good evening, {name}!", "🌙", "Let's wrap up the day together."],
    ["Hey {name}! Wrapping up for the day?", "", "Anything I can help you finish?"],
    ["Evening, {name}!", "✨", "Let's tie up any loose ends."],
    ["Hi {name}!", "🌙", "What can I help you with this evening?"],
    ["Good evening, {name}!", "😊", "What would you like to finish before tomorrow?"],
  ],
  reopen: [
    ["Welcome back, {name}!", "✨", "I'm ready when you are."],
    ["Good to see you again, {name}!", "😊", "Ready to get things done?"],
    ["Hey again, {name}!", "👋", "What can I help with next?"],
    ["Nice to see you, {name}!", "👋", "Where shall we pick up?"],
    ["Hi again, {name}!", "💜", "What shall we look at now?"],
  ],
};

export const group = (g: Group): Pair[] => TABLE[g].map(([text, emoji, sub], i) => ({ id: `${g}-${i}`, text, emoji, sub }));

export const band = (hour: number): Group => (hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening");

export const firstName = (name?: string | null) => name?.trim().split(/\s+/)[0] || null;

export function greetingFor(pair: Pair, name?: string | null) {
  const first = firstName(name);
  return first ? { text: pair.text.replace("{name}", first), emoji: pair.emoji } : { text: "Hey there!", emoji: "👋" };
}

const KEY = "amax.chat.welcome";
let memory: Seen = { seen: false };

export const session: Store = {
  get: () => {
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Seen) : memory;
    } catch {
      return memory;
    }
  },
  set: (s) => {
    memory = s;
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { return; }
  },
};

export function choose(hour: number, store: Store = session, rand: () => number = Math.random): Pair {
  const before = store.get();
  const pool = [...group(band(hour)), ...(before.seen ? group("reopen") : [])].filter((p) => p.id !== before.last);
  const pair = pool[Math.floor(rand() * pool.length) % pool.length];
  store.set({ seen: true, last: pair.id });
  return pair;
}
