import { describe, expect, it } from "vitest";
import { firstEmpty, openFormCard } from "../components/chat/open-card";

const card = (id: string, state: string, tool = "add_person", form: unknown = { fields: [] }) => ({ kind: "confirm", state, action: { id, tool, form } });
const said = { kind: "amax", text: "Fill in the card." };

describe("205 one Add person card at a time, with the chips out of its way", () => {
  it("AC1 the chips hide while a form card is open or being confirmed, and come back once it is confirmed, cancelled or the chat is empty", () => {
    expect(openFormCard([])).toBeNull();
    expect(openFormCard([said, card("a", "open")])).toBe("a");
    expect(openFormCard([said, card("a", "working")])).toBe("a");
    for (const ended of ["done", "cancelled", "expired", "error"]) expect(openFormCard([said, card("a", ended)])).toBeNull();
    expect(openFormCard([card("w", "open", "allocate", null)])).toBeNull();
    expect(openFormCard([card("a", "done"), card("b", "open")])).toBe("b");
  });

  it("AC1 a second Add a person finds the open card instead of making another, and lands on its first empty field", () => {
    const log = [card("a", "cancelled"), said, card("b", "open")];
    expect(openFormCard(log, "add_person")).toBe("b");
    expect(openFormCard(log, "add_role")).toBeNull();
    const focused: string[] = [];
    const field = (name: string, value: string, inside: string[] = []) => ({ name, value, closest: (sel: string) => (inside.includes(sel) ? {} : null), focus: () => focused.push(name) });
    const fields = [field("name", "Nimal Perera"), field("title", "  "), field("department", ""), field("workEmail", "", ["details:not([open])"])];
    firstEmpty(fields)?.focus();
    expect(focused).toEqual(["title"]);
    expect(firstEmpty([field("name", "N"), field("hiddenOne", "", ["[hidden]"]), field("workEmail", "", ["details:not([open])"])])).toBeNull();
  });
});
