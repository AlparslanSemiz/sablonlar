/**
 * Sınır kuralları: ihlal derlemeyi kırar. Kural gevşetilmez (docs/MIMARI.md, kod-kalitesi §8).
 * Her kuralın `comment` alanı düzeltme yönünü söyler; scripts/sinir.mjs ihlalle birlikte yazar.
 * Kural seçimi ve düzeyler: docs/adr/0010-mimari-kurallar-arac.md.
 */
const CEKIRDEK = "^src/features/[^/]+/(core|use-cases)\\.ts$";
// Kenar adaptörleri (G/Ç): D1 deposu, bildirim, dış sağlayıcı. Yalnız src/index.ts bağlar (kural 8).
const ADAPTOR = "^src/features/[^/]+/(d1-[a-z-]+|bildirim|saglayici-[a-z-]+)\\.ts$";
// Yetim denetiminin dışı: testleri, tip bildirimlerini ve yapılandırma dosyalarını kimse import etmez.
const YETIM_DISI = [
  "\\.(test|spec)\\.tsx?$",
  "\\.d\\.ts$",
  "(^|/)[^/]+\\.config\\.(ts|js|mjs|cjs)$",
  "(^|/)\\.[^/]+\\.(js|cjs|mjs)$",
];
// Sanal modüller çalışma zamanında vardır, diskte dosyası yoktur: çözülemeyen sayılmaz.
const SANAL_MODUL = "^(cloudflare|virtual):";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "cekirdek-hono-import-etmez",
      comment:
        "core.ts ve use-cases.ts framework bilmez (kural 1). Düzeltme: hono'ya dokunan kodu routes.ts'e taşı; çekirdek düz girdi alıp düz sonuç döndürsün.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "node_modules/(hono|@hono)/" },
    },
    {
      name: "cekirdek-veritabani-import-etmez",
      comment:
        "core.ts ve use-cases.ts D1/ORM/SQL kodu import etmez; G/Ç yalnız adaptörde (kural 1, 4). Düzeltme: core.ts'te bir depo arayüzü (port) tanımla, uygulamasını d1-*.ts adaptörüne yaz, src/index.ts'te bağla.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: {
        path: [
          "node_modules/(drizzle-orm|drizzle-kit|better-sqlite3)/",
          "/d1-[a-z-]+\\.ts$",
          "^src/db/",
        ],
      },
    },
    {
      name: "cekirdek-ag-adaptorlerini-import-etmez",
      comment:
        "core ve use-cases ağ adaptörünü (bildirim, sağlayıcı) import etmez; ağ yalnız adaptörde (kural 1, 4). Düzeltme: ihtiyacı core.ts'te bir arayüz olarak tanımla, adaptörü deps ile enjekte et.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "/(bildirim|saglayici-[a-z-]+)\\.ts$" },
    },
    {
      name: "cekirdek-platform-import-etmez",
      comment:
        "Bağımlılık içe doğru akar (kural 2). Düzeltme: platform/ koduna ihtiyaç duyan parçayı routes.ts ya da src/index.ts'e taşı, çekirdeğe parametre olarak ver.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: "^src/platform/" },
    },
    {
      name: "cekirdek-kenar-dosyalarini-import-etmez",
      comment:
        "core ve use-cases route/adaptör/bağlama noktasını import etmez (kural 2). Düzeltme: ters yönü çevir; routes.ts use-cases'i çağırsın, tersi olmasın.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { path: ["/routes\\.ts$", "^src/index\\.ts$"] },
    },
    {
      name: "cekirdek-node-yerlesiklerini-kullanmaz",
      comment:
        "Çekirdekte fs, path, crypto gibi çalışma ortamı modülleri yok. Düzeltme: gereken yeteneği (rastgelelik, zaman) deps ile dışarıdan al; Workers'ta Web API'si adaptörde kullanılır.",
      severity: "error",
      from: { path: CEKIRDEK },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "shared-saf",
      comment:
        "shared/ saf kalır: hono, D1 ya da platform yok. Düzeltme: o kodu kullanıldığı özelliğin içine ya da platform/'a taşı; shared/ yalnız bağımlılıksız yardımcıları barındırır.",
      severity: "error",
      from: { path: "^src/shared/" },
      to: {
        path: ["node_modules/(hono|@hono)/", "^src/platform/", "^src/features/", "^src/db/"],
      },
    },
    {
      name: "ozellikler-birbirini-import-etmez",
      comment:
        "Özellikler birbirinin içine girmez; paylaşılan kod shared/'a (kural 9). Düzeltme: ortak parçayı src/shared/'a taşı ya da birleştirmeyi src/index.ts'te yap.",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: "^src/features/$1/" },
    },
    {
      name: "ozellikler-index-import-etmez",
      comment:
        "Bağlama noktası en üsttedir; özellikler onu import etmez. Düzeltme: gereken değeri parametre olarak al; src/index.ts onu özelliğe versin.",
      severity: "error",
      from: { path: "^src/features/", pathNot: "\\.test\\.ts$" },
      to: { path: "^src/index\\.ts$" },
    },
    {
      name: "adaptor-yalniz-baglama-noktasindan",
      comment:
        "Adaptörleri (features/*/d1-*.ts, bildirim.ts, saglayici-*.ts) yalnız src/index.ts import eder (kural 8). Testler muaftır. Düzeltme: import'u sil; bağımlılığı use-cases.ts'te bir deps alanı olarak iste ve src/index.ts'te adaptörü oluşturup ver.",
      severity: "error",
      from: { pathNot: ["^src/index\\.ts$", "\\.test\\.ts$"] },
      to: { path: ADAPTOR },
    },
    {
      name: "cozulemeyen-modul-yok",
      comment:
        "Çözülemeyen import sessiz yeşile götürür (modül hiç taranmaz). Düzeltme: yolu ya da paket adını düzelt, eksik paketi package.json'a ekle; sanal modül (cloudflare:*) ise yalnız SANAL_MODUL kalıbıyla dışla.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, pathNot: SANAL_MODUL },
    },
    {
      name: "yetim-modul-yok",
      comment:
        "Ne import edilen ne import eden modül yetimdir: ölü kod ya da bağlanmamış özellik. Düzeltme: src/index.ts üzerinden bağla ya da sil (test, .d.ts ve yapılandırma dosyaları dışlıdır).",
      severity: "error",
      from: { orphan: true, pathNot: YETIM_DISI },
      to: {},
    },
    {
      name: "dongu-yok",
      comment:
        "Döngüsel bağımlılık 0. Düzeltme: döngüyü koparan ortak parçayı (tip, sabit) üçüncü bir modüle çıkar; iki yönlü ihtiyaç varsa birini deps ile enjekte et.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "dongu-yok-klasor",
      comment:
        "Klasörler arası döngü yok (örn. shared <-> platform): yön features -> platform -> shared. Düzeltme: geriye doğru olan import'u sil; paylaşılan parçayı daha alttaki klasöre (shared/) taşı.",
      scope: "folder",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  required: [
    {
      name: "routes-zod-ister",
      comment:
        "Her features/*/routes.ts girdiyi zod şemasıyla doğrular (kural 5: kenarda şema). Düzeltme: zod ya da @hono/zod-openapi import edip istek gövdesini/parametreleri şemayla ayrıştır; ham c.req.json() kullanma.",
      severity: "error",
      module: { path: "^src/features/[^/]+/routes\\.ts$" },
      to: { path: "^node_modules/(zod|@hono/zod-openapi)/" },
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
