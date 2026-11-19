import { defineConfig } from "@playwright/test";

// e2e gerçek yığına karşı koşar: yerel Worker (wrangler dev) + yerel D1 (göçler önce uygulanır).
// İki proje: JS açık ve JS kapalı (formlar JavaScript'siz de çalışmalı; ilerleyici iyileştirme).
const port = 8790;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    // axe sayfada betik çalıştırır: erişilebilirlik denetimi yalnız JS açık projede.
    {
      name: "chromium-jssiz",
      use: { browserName: "chromium", javaScriptEnabled: false },
      testIgnore: /erisilebilirlik/,
    },
  ],
  webServer: {
    command: `npx wrangler d1 migrations apply DB --local && npx wrangler dev --local --port ${port} --ip localhost --var ENVIRONMENT:development --var PAROLA_TEKRAR:1000`,
    url: `http://localhost:${port}/saglik`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false" },
  },
});
