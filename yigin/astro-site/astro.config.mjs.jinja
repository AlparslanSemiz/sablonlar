// Astro yapılandırması. Statik çıktı (dist/) Worker'ın varlıklarıdır (wrangler.jsonc assets).
// Tek yapılandırma: site.config.json (alan adı, ana dil, yasal bilgiler).
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";

const site = JSON.parse(readFileSync(new URL("./site.config.json", import.meta.url), "utf8"));

export default defineConfig({
  site: `https://${site.alanAdi}`,
  output: "static",
  trailingSlash: "always",
  compressHTML: true,
  build: {
    format: "directory",
    // CSP: satır içi <style> ve data: URL yok; stiller ve küçük varlıklar da ayrı dosya olarak gelir.
    inlineStylesheets: "never",
  },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
