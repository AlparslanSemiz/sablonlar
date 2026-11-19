import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const TEK_DOSYA = pathToFileURL(`${process.cwd()}/dist-tek/index.html`).href;

test("ağ kapalıyken uygulama açılır ve görev eklenir (service worker önbelleği)", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // clients.claim() sonrası sayfa service worker tarafından denetlenir.
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel("Yeni görev")).toBeVisible();
  await page.getByLabel("Yeni görev").fill("çevrimdışı görev");
  await page.getByRole("button", { name: "Ekle" }).click();
  await expect(page.getByRole("checkbox", { name: "çevrimdışı görev" })).toBeVisible();
  await context.setOffline(false);
});

test("manifest ve surum.json geçerli, sw.js ağdan (önbelleğe alınmaz) gelir", async ({
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "./" });
  expect(manifest.icons.length).toBeGreaterThan(0);
  const surum = await (await request.get("/surum.json")).json();
  expect(surum).toMatchObject({ version: expect.stringMatching(/^\d+\.\d+\.\d+$/) });
  const sw = await (await request.get("/sw.js")).text();
  expect(sw).not.toContain('/*SURUM*/ "gelistirme"');
  expect(sw).toMatch(/\.\/assets\/.+\.js/);
});

test("min_version aşılmışsa güncelleme uyarısı çıkar", async ({ page }) => {
  await page.route("**/surum.json", (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ version: "999.0.0", min_version: "999.0.0" }),
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("artık desteklenmiyor");
  await expect(page.getByRole("button", { name: "Güncelle" })).toBeVisible();
});

test("tek dosya derlemesinde service worker kaydı yok", async ({ page }) => {
  const istekler: string[] = [];
  page.on("request", (r) => istekler.push(r.url()));
  await page.goto(TEK_DOSYA);
  await expect(page.getByLabel("Yeni görev")).toBeVisible();
  // file:// kökeninde service worker API'si zaten kullanılamaz (hata fırlatır); kayıt sayılırsa > 0 olur.
  const kayitSayisi = await page.evaluate(async () => {
    try {
      return "serviceWorker" in navigator
        ? (await navigator.serviceWorker.getRegistrations()).length
        : 0;
    } catch {
      return 0;
    }
  });
  expect(kayitSayisi).toBe(0);
  expect(istekler.filter((u) => /sw\.js|manifest\.webmanifest/.test(u))).toEqual([]);
});
