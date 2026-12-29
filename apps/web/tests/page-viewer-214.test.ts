import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-ignore — plain ESM helper from the graph checker
import { walk } from "../../../scripts/graph/scan.mjs";
import { SIGN_IN_HEADER, withSignIn } from "../lib/sign-in-header";

describe("214 AC-4 an ended session leads to sign-in", () => {
  it.each([
    ["a screen", "/delivery", "/signin?next=%2Fdelivery"],
    ["a screen with a query", "/reports?by=month", "/signin?next=%2Freports%3Fby%3Dmonth"],
    ["the Overview", "/", "/signin"],
    ["a public page", "/signin", null],
  ])("AC-4 the proxy names where %s signs in, over the client's own header", (_n, path, want) => {
    const sent = new Headers({ [SIGN_IN_HEADER]: "https://evil.test/", cookie: "a=b" });
    const got = withSignIn(new URL(path, "http://localhost"), sent);
    expect(got.get(SIGN_IN_HEADER)).toBe(want);
    expect(got.get("cookie")).toBe("a=b");
  });

  it("AC-4 every app page and the layout read the viewer through pageViewer", () => {
    const files = [...walk(join(__dirname, "../app/(app)")) as Iterable<string>].filter((f) => /(page|layout)\.tsx$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter((f) => { const s = readFileSync(f, "utf8"); return !s.includes("await pageViewer()") || s.includes("getViewer"); })).toEqual([]);
  });
});
