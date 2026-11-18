import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";

// Hem `npm run build` (vite preview ile) hem `npm run build:tek` (dosyadan) çıktısı:
// CSP ihlali (securitypolicyviolation) ve konsol hatası/uyarısı 0 olmalı.
const TEK_DOSYA = pathToFileURL(`${process.cwd()}/dist-tek/index.html`).href;

type Kayit = { ihlaller?: string[] };

/** İhlalleri sayfa içinde `window.ihlaller`e, konsol ve sayfa hatalarını burada toplar. */
async function dinle(page: Page) {
  const olaylar: string[] = [];
  await page.addInitScript(() => {
    const kayit = window as unknown as Kayit;
    kayit.ihlaller = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      kayit.ihlaller?.push(`csp: ${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") olaylar.push(`konsol: ${m.text()}`);
  });
  page.on("pageerror", (hata) => olaylar.push(`sayfa hatası: ${hata.message}`));
  const tumu = async () => [
    ...(await page.evaluate(() => (window as unknown as Kayit).ihlaller ?? [])),
    ...olaylar,
  ];
  return tumu;
}

async function kullan(page: Page): Promise<void> {
  await page.getByLabel("Yeni görev").fill("süt al");
  await page.getByRole("button", { name: "Ekle" }).click();
  await page.getByRole("checkbox", { name: "süt al" }).check();
  const indirme = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dışa aktar" }).click();
  expect((await indirme).suggestedFilename()).toBe("yedek.json");
  await page.getByLabel("Yedekten içe aktar").setInputFiles({
    name: "bozuk.json",
    mimeType: "application/json",
    buffer: Buffer.from("{bozuk"),
  });
  await expect(page.getByRole("alert")).toContainText("geçerli bir JSON değil");
}

test("build: CSP ihlali ve konsol hatası yok", async ({ page }) => {
  const olaylar = await dinle(page);
  await page.goto("/");
  await kullan(page);
  expect(await olaylar()).toEqual([]);
});

test("build:tek: CSP ihlali ve konsol hatası yok (özetli satır içi blok)", async ({ page }) => {
  const olaylar = await dinle(page);
  await page.goto(TEK_DOSYA);
  await kullan(page);
  expect(await olaylar()).toEqual([]);
});

test("CSP gerçekten uygulanıyor: satır içi betik engellenir", async ({ page }) => {
  const olaylar = await dinle(page);
  await page.goto("/");
  await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.enjekte = true";
    document.head.append(s);
  });
  await expect
    .poll(async () => (await olaylar()).some((o) => o.startsWith("csp: script-src")))
    .toBe(true);
  expect(await page.evaluate(() => "enjekte" in window)).toBe(false);
});
