import type { ChatSuggestion } from "@amax/core";

const PAGE = [""];

export const chatSuggestions: ChatSuggestion[] = [
  { routes: PAGE, label: "How is delivery doing?", prompt: "How is delivery doing this month?", tool: "get_health" },
  { routes: PAGE, label: "What needs me this week?", prompt: "What needs my attention this week?", tool: "get_health" },
  { routes: PAGE, label: "Who is over-allocated?", prompt: "Who is over-allocated in the next 90 days?", tool: "get_health" },
  { routes: PAGE, label: "Are timesheets in?", prompt: "Which timesheets are still open?", tool: "get_health" },
  { routes: PAGE, label: "What is coming up?", prompt: "What is coming up in the next month?", tool: "get_health" },
];
