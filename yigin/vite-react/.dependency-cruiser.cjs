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
      comment: "shared/ features/ ya da app/ import etmez.",
      from: { path: "^src/shared/" },
      to: { path: "^src/(features|app)/" },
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
