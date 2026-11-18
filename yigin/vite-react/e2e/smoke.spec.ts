import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("görev ekle, yenile, görev kalıcı", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Yeni görev").fill("süt al");
  await page.getByRole("button", { name: "Ekle" }).click();
  await expect(page.getByRole("checkbox", { name: "süt al" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "süt al" })).toBeVisible();
});

test("axe: ciddi ve kritik erişilebilirlik ihlali yok (tr ve en)", async ({ page }) => {
  for (const dil of ["tr", "en"]) {
    await page.goto(`/?lang=${dil}`);
    await page.getByRole("textbox").first().fill("örnek görev");
    await page.locator("form button[type=submit]").click();
    await expect(page.getByRole("checkbox")).toBeVisible();
    const sonuc = await new AxeBuilder({ page }).analyze();
    const agir = sonuc.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(agir.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    await page.evaluate(() => localStorage.clear());
  }
});
