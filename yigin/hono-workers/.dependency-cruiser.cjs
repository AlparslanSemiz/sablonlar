/** Sınır kuralları: ihlal derlemeyi kırar. Kural gevşetilmez (docs/MIMARI.md, kod-kalitesi §8). */
const CEKIRDEK = "^src/features/[^/]+/(core|use-cases)\\.ts$";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "cekirdek-hono-import-etmez",
      comment: "core.ts ve use-cases.ts framework bilmez (kural 1).",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "node_modules/(hono|@hono)/" },
    },
    {
      name: "cekirdek-veritabani-import-etmez",
      comment:
        "core.ts ve use-cases.ts D1/ORM/SQL kodu import etmez; G/Ç yalnız adaptörde (kural 1, 4).",
      severity: "error",
      from: { path: CEKIRDEK },
      to: {
        path: ["node_modules/(drizzle-orm|drizzle-kit|better-sqlite3)/", "/d1-[a-z-]+\\.ts$"],
      },
    },
    {
      name: "cekirdek-ag-adaptorlerini-import-etmez",
      comment:
        "core ve use-cases ağ adaptörünü (bildirim, sağlayıcı) import etmez; ağ yalnız adaptörde (kural 1, 4).",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "/(bildirim|saglayici-[a-z-]+)\\.ts$" },
    },
    {
      name: "cekirdek-platform-import-etmez",
      comment: "Bağımlılık içe doğru akar (kural 2).",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "^src/platform/" },
    },
    {
      name: "cekirdek-kenar-dosyalarini-import-etmez",
      comment: "core ve use-cases route/adaptör/bağlama noktasını import etmez (kural 2).",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: ["/routes\\.ts$", "^src/index\\.ts$"] },
    },
    {
      name: "cekirdek-node-yerlesiklerini-kullanmaz",
      comment: "Çekirdekte fs, path, crypto gibi çalışma ortamı modülleri yok.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "shared-saf",
      comment: "shared/ saf kalır: hono, D1 ya da platform yok.",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: ["node_modules/(hono|@hono)/", "^src/platform/", "^src/features/"] },
    },
    {
      name: "ozellikler-birbirini-import-etmez",
      comment: "Özellikler birbirinin içine girmez; paylaşılan kod shared/'a (kural 9).",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: "^src/features/$1/" },
    },
    {
      name: "ozellikler-index-import-etmez",
      comment: "Bağlama noktası en üsttedir; özellikler onu import etmez.",
      severity: "error",
      from: { path: "^src/features/", pathNot: "\\.test\\.ts$" },
      to: { path: "^src/index\\.ts$" },
    },
    {
      name: "dongu-yok",
      comment: "Döngüsel bağımlılık 0.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: "node_modules" },
    moduleSystems: ["es6", "cjs"],
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
