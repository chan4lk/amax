import { expect, test } from "@playwright/test";
import { signIn } from "./ask";
import { completedRelease } from "./releases";

test("158 AC-9 a completed release's PROD note downloads as Word from its page", async ({ page }) => {
  test.setTimeout(120_000);
  const version = `v9.8.${Date.now() % 100000}`;
  await completedRelease(version);
  await signIn(page, "maya@lumenlabs.test", `/delivery/releases/CON/${version}`);
  const exports = page.getByRole("group", { name: "Export release note" });
  await expect(exports.getByRole("link", { name: "UAT .docx release note download" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), exports.getByRole("link", { name: "PROD .docx release note download" }).click()]);
  expect(download.suggestedFilename()).toBe(`Contoso Portal_PROD Release Note_${version}.docx`);
  const res = await page.request.get((await exports.getByRole("link", { name: /^PROD \.docx/ }).getAttribute("href"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  expect((await res.body()).subarray(0, 2).toString()).toBe("PK");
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
