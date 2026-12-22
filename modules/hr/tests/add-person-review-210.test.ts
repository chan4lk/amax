import { describe, expect, it } from "vitest";
import { END_BEFORE_START, NO_END, onProbationOf, probationProblem } from "../server/probation-on-add";
import { regionFor } from "../server/region-of";

const REGIONS = [
  { id: "e-lk", name: "Lumen Labs Lanka (Pvt) Ltd", country: "LK" },
  { id: "e-au", name: "Lumen Labs Australia Pty Ltd", country: "AU" },
];

describe("210 review: the add_person card and service read what the model sends", () => {
  it.each([
    ["the full name", "Lumen Labs Lanka (Pvt) Ltd", "e-lk"],
    ["the full name in another case", "lumen labs australia pty ltd", "e-au"],
    ["a country name", "Sri Lanka", "e-lk"],
    ["a country name in another case", "australia", "e-au"],
    ["a country code", "AU", "e-au"],
    ["an id", "e-lk", "e-lk"],
  ])("finds the region by %s", (_how, entity, id) => {
    expect(regionFor(REGIONS, entity)?.id).toBe(id);
  });

  it.each([["an unknown country", "India"], ["nothing", undefined], ["a country two entities share", "LK"]])("guesses no region for %s", (_how, entity) => {
    const two = [...REGIONS, { id: "e-lk2", name: "Lumen Labs Lanka Two", country: "LK" }];
    expect(regionFor(two, entity)).toBeUndefined();
  });

  it.each([
    [{ probationEndsOn: "2027-06-01" }, "yes"],
    [{ onProbation: "no" as const, probationEndsOn: "2027-06-01" }, "no"],
    [{}, "no"],
    [{ onProbation: "yes" as const }, "yes"],
  ])("an end date alone means on probation: %j", (a, want) => {
    expect(onProbationOf(a)).toBe(want);
  });

  it.each([
    ["an end date before the start, with no contract type", { probationEndsOn: "2027-01-01", joinedOn: "2027-02-01" }, false, END_BEFORE_START],
    ["probation with no end date on the draft", { onProbation: "yes" as const }, true, undefined],
    ["probation with no end date at confirm", { onProbation: "yes" as const }, false, NO_END],
    ["a bad end date on the draft", { onProbation: "yes" as const, probationEndsOn: "soon" }, true, "Enter a real date, like 2027-01-05"],
  ])("%s", (_name, a, draft, message) => {
    expect(probationProblem(a, draft)?.message).toBe(message);
  });
});
