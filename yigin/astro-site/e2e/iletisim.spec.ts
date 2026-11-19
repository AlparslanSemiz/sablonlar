// İletişim formu: alanlar görünür, honeypot görünmez; JS'siz gönderim 303/durum ile döner.
import { expect, test } from "@playwright/test";

test("iletişim formu görünür; honeypot görünmez", async ({ page }) => {
  await page.goto("/en/iletisim/");
  await expect(page.locator("#iletisim-ad")).toBeVisible();
  await expect(page.locator("#iletisim-eposta")).toBeVisible();
  await expect(page.locator("#iletisim-mesaj")).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();
  await expect(page.locator("#iletisim-web")).toBeHidden();
  await expect(page.locator("#gonderildi")).toBeHidden();
});

test.describe("JS kapalı gönderim", () => {
  test.use({ javaScriptEnabled: false });

  test("form POST edilir; yapılandırma yoksa 503, varsa 303 ile durum bağlantısı", async ({
    page,
  }) => {
    await page.goto("/en/iletisim/");
    await page.locator("#iletisim-ad").fill("Deneme");
    await page.locator("#iletisim-mesaj").fill("Bu bir deneme mesajıdır, gönderilmemeli.");
    const [yanit] = await Promise.all([
      page.waitForNavigation(),
      page.locator('button[type="submit"]').click(),
    ]);
    const durumBagi = /\/en\/iletisim\/#(hata|dogrulama-hatasi|gonderildi)$/.test(page.url());
    expect(
      yanit?.status() === 503 || durumBagi,
      `beklenmeyen sonuç: ${yanit?.status()} ${page.url()}`,
    ).toBe(true);
  });
});

test("bekleme listesi (waitlist modülü varsa): form görünür, honeypot görünmez", async ({
  page,
}) => {
  const yanit = await page.goto("/tr/bekleme/");
  test.skip(yanit?.status() === 404, "waitlist modülü seçilmedi");
  await expect(page.locator("#bekleme-eposta")).toBeVisible();
  await expect(page.locator("#bekleme-web")).toBeHidden();
});

test("blog (blog modülü varsa): liste ve RSS", async ({ page, request }) => {
  const yanit = await page.goto("/tr/blog/");
  test.skip(yanit?.status() === 404, "blog modülü seçilmedi");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const rss = await request.get("/tr/rss.xml");
  expect(rss.status()).toBe(200);
  expect(await rss.text()).toContain("<rss");
});
