import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { askAndConfirm, signIn } from "./ask";
import { knownIssuesProject, shipToUat } from "./known-issues-seed";

const PizZip = createRequire(join(import.meta.dirname, "../../../../modules/delivery/package.json"))("pizzip");

async function uatNote(page: Page, version: string) {
  await page.goto(`/delivery/releases/KNI/${version}`);
  const href = await page.getByRole("group", { name: "Export release note" }).getByRole("link", { name: /^UAT \.docx/ }).getAttribute("href");
  const xml: string = new PizZip(await (await page.request.get(href!)).body()).file("word/document.xml").asText();
  return [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" ");
}

test("210 AC-10 a UAT note lists known and found-and-fixed issues, one closes in chat, and the next release carries the other", async ({ page }) => {
  test.setTimeout(180_000);
  const n = Date.now() % 1_000_000;
  const [a, b] = [`KNI-${String(n).padStart(6, "0")}`, `KNI-${String((n + 1) % 1_000_000).padStart(6, "0")}`];
  const [v1, v2] = [`v8.1.${n}`, `v8.2.${n}`];
  await knownIssuesProject([a, b]);
  await shipToUat(v1, [a]);
  await signIn(page, "maya@lumenlabs.test", `/delivery/releases/KNI/${v1}`);
  const card = page.getByRole("region", { name: "Known issues" });
  await expect(card.getByRole("row").filter({ hasText: `${a}-F1` })).toContainText("A major issue in E2E notebook export");
  await expect(card.getByRole("row").filter({ hasText: `${a}-F3` })).toContainText("A blocker issue in E2E notebook export");
  const first = await uatNote(page, v1);
  expect(first.slice(first.indexOf("Found and fixed before release"), first.indexOf("5. Known issues"))).toContain("A blocker issue in E2E notebook export");
  expect(first.slice(first.indexOf("5. Known issues"), first.indexOf("6. Deployment information")).match(/A major issue in E2E notebook export/g)).toHaveLength(2);
  expect(first).not.toContain("src/export");

  await page.goto(`/delivery/proposals/${a}`);
  const findings = page.getByRole("region", { name: "Review findings" });
  await askAndConfirm(page, findings.getByRole("button", { name: `Ask to close ${a}-F1` }), { pin: `${a}-F1 major finding`, prompt: `Close finding ${a}-F1. Reason: `, type: "Not a defect", confirm: "Close finding", done: `Done: ${a}-F1 is closed` });

  await shipToUat(v2, [b]);
  const next = await uatNote(page, v2);
  const known = next.slice(next.indexOf("Known issues"), next.indexOf("Deployment information"));
  expect(known.split(`${a} (${v1})`)).toHaveLength(2);
  expect(next).not.toContain("Found and fixed before release");
  await expect(page.getByRole("region", { name: "Known issues" }).getByText(`Carried from ${v1}`)).toBeVisible();
});
