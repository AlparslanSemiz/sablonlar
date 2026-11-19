// Erişilebilirlik (axe, WCAG 2.x A/AA) ve CSP: her dilde, gezintide bulunan her sayfa taranır
// (blog ve bekleme listesi modülleri seçiliyse onlar da kendiliğinden girer).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ETIKETLER = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const dil of ["tr", "en", "de"] as const) {
  test(`${dil}: gezintideki ve alt bilgideki her sayfada axe ihlali yok`, async ({ page }) => {
    await page.goto(`/${dil}/`);
    const bagIcerik = await page
      .locator("header nav:not(.diller) a, footer a")
      .evaluateAll((a) => a.map((e) => e.getAttribute("href") ?? ""));
    const yollar = [...new Set([`/${dil}/`, ...bagIcerik.filter((h) => h.startsWith(`/${dil}/`))])];
    expect(yollar.length).toBeGreaterThanOrEqual(4);
    for (const yol of yollar) {
      await page.goto(yol);
      const sonuc = await new AxeBuilder({ page }).withTags(ETIKETLER).analyze();
      expect(sonuc.violations.map((v) => `${yol}: ${v.id} (${v.impact})`)).toEqual([]);
    }
  });
}

test("güvenlik başlıkları sayfada gelir, çerez yok ve CSP ihlali olmaz", async ({ page }) => {
  const ihlaller: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) ihlaller.push(m.text());
  });
  // Turnstile betiği ağa bağlıdır: yükleme beklenmez; CSP ihlalleri ayrıştırma sırasında zaten raporlanır.
  const yanit = await page.goto("/tr/iletisim/", { waitUntil: "domcontentloaded" });
  const basliklar = yanit?.headers() ?? {};
  expect(basliklar["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(basliklar["x-content-type-options"]).toBe("nosniff");
  expect(basliklar["set-cookie"]).toBeUndefined();
  expect(ihlaller).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
});
