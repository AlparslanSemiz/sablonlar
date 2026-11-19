import { defineConfig } from "@playwright/test";

// e2e gerçek yığına karşı koşar: derlenmiş site (dist/) yerel Worker (wrangler dev) üzerinden sunulur;
// güvenlik başlıkları ve form ucu Worker'dan gelir. `npm run e2e` önce derler.
const port = 8788;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `npx wrangler dev --local --port ${port} --ip 127.0.0.1`,
    url: `http://127.0.0.1:${port}/saglik`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
