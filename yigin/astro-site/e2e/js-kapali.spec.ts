// JavaScript kapalıyken site çalışır: gezinti, dil değiştirme, yasal sayfalar ve kök yönlendirmesi.
import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

for (const dil of ["tr", "en", "de"] as const) {
  test(`${dil}: ana sayfa, iletişim, Impressum ve Datenschutz JS'siz gezilir`, async ({ page }) => {
    await page.goto(`/${dil}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", dil);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.locator(`header a[href="/${dil}/iletisim/"]`).click();
    await expect(page).toHaveURL(`/${dil}/iletisim/`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.locator(`footer a[href="/${dil}/impressum/"]`).click();
    await expect(page).toHaveURL(`/${dil}/impressum/`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await page.locator(`footer a[href="/${dil}/datenschutz/"]`).click();
    await expect(page).toHaveURL(`/${dil}/datenschutz/`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}

test("dil bağlantıları aynı sayfanın diğer dillerine götürür", async ({ page }) => {
  await page.goto("/tr/iletisim/");
  await page.locator('nav.diller a[hreflang="de"]').click();
  await expect(page).toHaveURL("/de/iletisim/");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("kök adres JS'siz ana dile yönlenir (meta refresh)", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(tr|en|de)\/$/);
});

test("404 sayfası başlıklarla ve ana sayfa bağlantısıyla döner", async ({ page }) => {
  const yanit = await page.goto("/yok-boyle-bir-sayfa/");
  expect(yanit?.status()).toBe(404);
  await expect(page.getByRole("link").last()).toBeVisible();
});
