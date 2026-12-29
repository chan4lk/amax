import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./ask";
import { completedRelease } from "./releases";

test("158 AC-9, 205 AC-9 a completed release's PROD note downloads as Word from its page, beside its unattributed proposals", async ({ page }) => {
  test.setTimeout(120_000);
  const version = `v9.8.${Date.now() % 100000}`;
  const loose = await completedRelease(version, `E2E loose ${version}`);
  await signIn(page, "maya@lumenlabs.test", `/delivery/releases/CON/${version}`);
  const unattributed = page.getByRole("list", { name: "Verified proposals in no release" });
  await expect(unattributed.getByRole("link", { name: new RegExp(`${loose}`) })).toBeVisible();
  const exports = page.getByRole("group", { name: "Export release note" });
  await expect(exports.getByRole("link", { name: "UAT .docx release note download" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), exports.getByRole("link", { name: "PROD .docx release note download" }).click()]);
  expect(download.suggestedFilename()).toBe(`Contoso Portal_PROD Release Note_${version}.docx`);
  const res = await page.request.get((await exports.getByRole("link", { name: /^PROD \.docx/ }).getAttribute("href"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  expect((await res.body()).subarray(0, 2).toString()).toBe("PK");
});

test("206 AC-8 a release with a fix tags it on its page, and its PROD note lists it under Bug fixes", async ({ page }) => {
  test.setTimeout(120_000);
  const version = `v9.9.${Date.now() % 100000}`;
  const title = `E2E crash ${version}`;
  await completedRelease(version, undefined, title);
  await signIn(page, "maya@lumenlabs.test", `/delivery/releases/CON/${version}`);
  const row = page.getByRole("list", { name: "Proposals in this release" }).getByRole("listitem").filter({ hasText: title });
  await expect(row.getByText("Fix", { exact: true })).toBeVisible();
  const href = await page.getByRole("group", { name: "Export release note" }).getByRole("link", { name: /^PROD \.docx/ }).getAttribute("href");
  const PizZip = createRequire(join(import.meta.dirname, "../../../../modules/delivery/package.json"))("pizzip");
  const xml: string = new PizZip(await (await page.request.get(href!)).body()).file("word/document.xml").asText();
  const text = [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" ");
  expect(text.slice(text.indexOf("4. Bug fixes"), text.indexOf("5. Known issues"))).toContain(title);
});

test("159 AC-1, AC-4 and AC-11 chat gives a release note's download and offers the release's pin", async ({ page }) => {
  test.setTimeout(120_000);
  const version = `v9.7.${Date.now() % 100000}`;
  await completedRelease(version);
  await signIn(page, "maya@lumenlabs.test", "/");
  await page.getByRole("button", { name: "Ask amax" }).click();
  await page.getByLabel("Message amax").fill(`Give me the release note for CON ${version}, PROD`);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const chat = page.getByRole("complementary", { name: "amax chat" });
  const file = chat.getByRole("link", { name: `Download PROD .docx release note for ${version}` });
  await expect(file).toBeVisible();
  const res = await page.request.get((await file.getAttribute("href"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  await chat.getByRole("group", { name: "Suggested pins" }).getByRole("button", { name: `Pin Contoso Portal ${version} to chat` }).click();
  await expect(chat.locator(".pinchip > span").last()).toHaveText(`Contoso Portal ${version}`);
});
