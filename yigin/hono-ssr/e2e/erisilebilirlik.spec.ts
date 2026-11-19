import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// axe: WCAG 2.1 AA ihlali yok (giriş, kayıt, ana sayfa).
for (const yol of ["/", "/giris", "/kayit"]) {
  test(`erişilebilirlik: ${yol}`, async ({ page }) => {
    await page.goto(yol);
    const sonuc = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(sonuc.violations).toEqual([]);
  });
}
