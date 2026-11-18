import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));

export default defineConfig({
  test: {
    coverage: {
      provider: "istanbul",
      include: ["src/features/*/core.ts", "src/shared/authorize.ts", "src/shared/ids.ts"],
      reporter: ["text", "json-summary"],
      // Çekirdek ve saf paylaşılan kodda kapsama eşiği; düşürmek yasak (docs/MIMARI.md, kod-kalitesi).
      thresholds: { lines: 80, statements: 80, branches: 80, functions: 80 },
    },
    projects: [
      {
        // Saf birim testleri: veritabanı ve HTTP yok, hızlı.
        extends: false,
        test: {
          name: "birim",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/routes.test.ts", "src/**/*.workers.test.ts"],
        },
      },
      {
        // Kenar testleri: gerçek (yerel) D1, Workers çalışma zamanı.
        extends: false,
        plugins: [
          cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
            miniflare: { bindings: { TEST_MIGRATIONS: migrations, ENVIRONMENT: "test" } },
          }),
        ],
        test: {
          name: "kenar",
          include: ["src/**/routes.test.ts", "src/**/*.workers.test.ts"],
          setupFiles: ["./test/apply-migrations.ts"],
        },
      },
    ],
  },
});
