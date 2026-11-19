/** Temiz mimari sınırları (docs/MIMARI.md). Derleme geçsin diye gevşetilmez. */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Döngüsel bağımlılık 0 olmalı.",
      from: {},
      to: { circular: true },
    },
    {
      name: "core-is-pure",
      severity: "error",
      comment:
        "core.ts, use-cases.ts ve yedek.ts React, react-dom ya da tarayıcı depolama adaptörlerini import etmez (kural 1, 2, 4).",
      from: { path: "^src/features/[^/]+/(core|use-cases|yedek)\\.ts$" },
      to: {
        path: [
          "^node_modules/(react|react-dom)/",
          "^src/features/[^/]+/[^/]*-store\\.ts$",
          "^src/features/[^/]+/components/",
          "^src/shared/browser-",
        ],
      },
    },
    {
      name: "features-are-isolated",
      severity: "error",
      comment: "Özellikler birbirinin içine girmez; ortak kod shared/ altında (kural 9).",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: "^src/features/$1/" },
    },
    {
      name: "features-not-to-app",
      severity: "error",
      comment: "Yön app -> features -> shared; ters yön yok.",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
    {
      name: "shared-imports-nothing-above",
      severity: "error",
      comment: "shared/ features/, platform/ ya da app/ import etmez.",
      from: { path: "^src/shared/" },
      to: { path: "^src/(features|platform|app)/" },
    },
    {
      name: "features-not-to-platform",
      severity: "error",
      comment:
        "features/ platform/ adaptörlerini import etmez; port features/<ad>/portlar.ts içinde, adaptör platform/ altında, bağlama app/compose.ts içinde (docs/adr/0009).",
      from: { path: "^src/features/" },
      to: { path: "^src/platform/" },
    },
    {
      name: "platform-web-not-to-tauri",
      severity: "error",
      comment:
        "Web adaptörleri Tauri adaptörlerini import etmez (web üretiminde src/platform/tauri yoktur).",
      from: { path: "^src/platform/web/" },
      to: { path: "^src/platform/tauri/" },
    },
    {
      name: "platform-not-to-app",
      severity: "error",
      comment:
        "Yön app -> platform -> features (yalnız tipler/portlar) -> shared; platform app/ import etmez.",
      from: { path: "^src/platform/" },
      to: { path: "^src/app/" },
    },
    {
      name: "no-test-imports-from-prod",
      severity: "error",
      comment: "Üretim kodu test dosyasını import etmez.",
      from: { pathNot: "\\.test\\.tsx?$" },
      to: { path: "\\.test\\.tsx?$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    includeOnly: "^src|^node_modules/(react|react-dom)/",
    exclude: { path: "\\.test\\.tsx?$|^src/main\\.tsx$" },
  },
};
