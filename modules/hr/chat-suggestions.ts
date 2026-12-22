import type { ChatSuggestion } from "@amax/core";

const PEOPLE = ["", "e/:entity"];

export const chatSuggestions: ChatSuggestion[] = [
  { routes: PEOPLE, label: "Add a person", prompt: "Add a person", tool: "add_person", card: true, icon: "add-person" },
  { routes: PEOPLE, label: "Whose probation ends this month?", prompt: "Whose probation ends this month?", tool: "people_lists", answer: { list: "probation_due" }, icon: "calendar" },
  { routes: PEOPLE, label: "Show this quarter's joiners", prompt: "Show this quarter's joiners", tool: "people_lists", answer: { list: "quarter_joiners" }, icon: "chart" },
  { routes: PEOPLE, label: "Who reports to me?", prompt: "Who reports to me?", tool: "people_lists", answer: { list: "my_reports" }, icon: "person" },
];

export const chatWelcome = { assistant: "People assistant", intro: "Your friendly People assistant. Ask me anything about your team, joiners, probation and more.", subject: "your people" };
