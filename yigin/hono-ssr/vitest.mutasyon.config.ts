import { defineConfig } from "vitest/config";

// Mutasyon yalnız saf çekirdek testlerini koşar (Workers havuzu yavaş ve gereksiz).
export default defineConfig({
  test: { environment: "node", include: ["src/**/core.test.ts"] },
});
