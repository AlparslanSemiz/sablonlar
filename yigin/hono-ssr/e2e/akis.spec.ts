import { expect, test } from "@playwright/test";

// Uçtan uca akış, JS açık ve kapalı iki projede: kayıt → not ekle → çıkış → giriş → not görünür.
// E-posta her koşuda eşsizdir (yerel D1 koşular arasında kalır).
const PAROLA = "dogru-parola-123";

test("kayıt, not, çıkış ve giriş JavaScript olmadan da çalışır", async ({ page }, bilgi) => {
  const eposta = `e2e-${bilgi.project.name}-${Date.now()}@ornek.example`;
  await page.goto("/kayit");
  await page.getByLabel("E-posta").fill(eposta);
  await page.getByLabel("Parola").fill(PAROLA);
  await page.getByRole("button", { name: "Kayıt ol" }).click();
  await expect(page.getByText(eposta)).toBeVisible();

  await page.getByRole("link", { name: "Notlarına git" }).click();
  await page.getByLabel("Yeni not").fill("e2e notu");
  await page.getByRole("button", { name: "Ekle" }).click();
  await expect(page.getByText("e2e notu")).toBeVisible();

  await page.getByRole("button", { name: "Çıkış" }).click();
  await expect(page.getByRole("link", { name: "Giriş", exact: true })).toBeVisible();
  await page.goto("/notlar");
  await expect(page).toHaveURL(/\/giris$/);

  await page.getByLabel("E-posta").fill(eposta);
  await page.getByLabel("Parola").fill(PAROLA);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.goto("/notlar");
  await expect(page.getByText("e2e notu")).toBeVisible();
});

test("yanlış parola formu hata mesajıyla yeniden gösterir", async ({ page }) => {
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill("yok@ornek.example");
  await page.getByLabel("Parola").fill("yanlis-parola-1");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("alert")).toContainText("E-posta ya da parola hatalı.");
});
