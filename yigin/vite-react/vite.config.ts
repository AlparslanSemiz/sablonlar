import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

// `vite build --mode tek` -> dist-tek/index.html (JS ve CSS içine gömülü, tek dosya).
export default defineConfig(({ mode }) => {
  const tek = mode === "tek";
  return {
    plugins: [react(), tailwindcss(), ...(tek ? [viteSingleFile()] : [])],
    build: { outDir: tek ? "dist-tek" : "dist" },
    test: {
      include: ["src/**/*.test.{ts,tsx}"],
      coverage: {
        provider: "v8",
        include: ["src/features/*/core.ts"],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  };
});
