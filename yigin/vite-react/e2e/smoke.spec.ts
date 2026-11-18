import { expect, test } from "@playwright/test";

test("görev ekle, yenile, görev kalıcı", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Yeni görev").fill("süt al");
  await page.getByRole("button", { name: "Ekle" }).click();
  await expect(page.getByRole("checkbox", { name: "süt al" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "süt al" })).toBeVisible();
});
