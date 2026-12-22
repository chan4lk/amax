import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardField } from "@amax/core";
import { PickList } from "../components/chat/PickList";
import { pickItems } from "../components/chat/pick-items";

type Pick = Extract<CardField, { kind: "pick" }>;
const departments: Pick = { name: "department", label: "Department", kind: "pick", add: "+ Add new department",
  options: ["Engineering", "Quality", "People and Culture", "Finance"].map((d) => ({ value: d, label: d })) };
const managers: Pick = { name: "managerEmployeeNo", label: "Reporting manager", kind: "pick",
  options: [{ value: "LL-0101", label: "Maya Fernando", detail: "Delivery manager" }, { value: "LL-0233", label: "Nimal Silva", detail: "Tech lead" }] };
const draw = (field: Pick, query: string) => renderToStaticMarkup(createElement(PickList, { id: "l", items: pickItems(field, query), active: 0, query, onPick: () => {} }));

describe("205 typeahead fields", () => {
  it("AC2 matches anywhere in the name, marks the match, names managers with their title, and ends with the add item", () => {
    expect(pickItems(departments, "cul").map((i) => i.label)).toEqual(["People and Culture", "+ Add new department: “cul”"]);
    expect(draw(departments, "cul")).toContain("People and <b>Cul</b>ture");
    expect(draw(departments, "cul")).toMatch(/role="option" aria-selected="true"/);
    const roles: Pick = { name: "title", label: "Role", kind: "pick", free: true, add: "+ Add new role", options: Array.from({ length: 12 }, (_, i) => ({ value: `Role ${i}`, label: `Role ${i}` })) };
    expect(pickItems(roles, "").map((i) => i.label)).toEqual([...roles.options.map((o) => o.label), "+ Add new role"]);
    const html = draw(managers, "may");
    expect(html).toContain("<b>May</b>a Fernando");
    expect(html).toContain(" · Delivery manager");
    expect(html).not.toContain("Nimal Silva");
  });
});
