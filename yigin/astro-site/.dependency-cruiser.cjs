/**
 * Sınır kuralları: ihlal derlemeyi kırar. Kural gevşetilmez (docs/MIMARI.md).
 * Her kuralın `comment` alanı düzeltme yönünü söyler; scripts/sinir.mjs ihlalle birlikte yazar.
 * Kural seçimi ve düzeyler: docs/adr/0006-mimari-kurallar-arac.md.
 */
const CEKIRDEK = "^worker/core/";
// Worker adaptörleri (G/Ç): D1 deposu, e-posta/hız sınırı/Turnstile bağlamaları. Yalnız uç dosyaları
// (worker/index.ts, worker/<özellik>/ucu.ts, bekleme/temizlik.ts cron girişi) bağlar (kural 8).
const ADAPTOR = "^worker/[^/]+/(adaptorler|d1-[a-z-]+)\\.ts$";
const UC_DOSYALARI = ["^worker/index\\.ts$", "^worker/[^/]+/(ucu|temizlik)\\.ts$", "\\.test\\.ts$"];
// Yetim denetiminin dışı: testleri, tip bildirimlerini ve yapılandırma dosyalarını kimse import etmez.
const YETIM_DISI = [
  "\\.(test|spec)\\.tsx?$",
  "\\.d\\.ts$",
  "(^|/)[^/]+\\.config\\.(ts|js|mjs|cjs)$",
  "(^|/)\\.[^/]+\\.(js|cjs|mjs)$",
];
// Sanal modüller (astro:content, cloudflare:workers) çalışma zamanında vardır, diskte dosyası yoktur.
const SANAL_MODUL = "^(astro|cloudflare|virtual):";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "worker-core-saf",
      comment:
        "worker/core/ saf kalır: yalnız kendi içindeki modülleri import eder (framework, astro, platform bağlaması, ağ ve dosya sistemi yok; kural 1, 4). Düzeltme: dış dünyaya dokunan kodu bir uç dosyasına (ucu.ts) ya da adaptöre taşı; çekirdeğe parametre olarak ver.",
      severity: "error",
      from: { path: CEKIRDEK, pathNot: "\\.test\\.ts$" },
      to: { pathNot: CEKIRDEK },
    },
    {
      name: "worker-sayfa-import-etmez",
      comment:
        "Worker, derlenen site kodunu (src/) import etmez; tek bağ dist/ çıktısıdır (kural 2). Düzeltme: ortak mantığı worker/core/ altına taşı; site kodu da oradan import etmesin (iki ayrı ortam).",
      severity: "error",
      from: { path: "^worker/" },
      to: { path: "^src/" },
    },
    {
      name: "sayfa-worker-import-etmez",
      comment:
        "Site kodu (src/) worker/ içindekini import etmez; ikisi ayrı çalışma ortamıdır. Düzeltme: paylaşılan saf kodu iki tarafın da okuyacağı bir yere çıkarma; istemciden Worker'a HTTP (/api/*) ile konuş.",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^worker/" },
    },
    {
      name: "adaptor-yalniz-baglama-noktasindan",
      comment:
        "Worker adaptörlerini (worker/*/adaptorler.ts, d1-*.ts) yalnız worker/index.ts ve uç dosyaları (ucu.ts, temizlik.ts) import eder (kural 8). Testler muaftır. Düzeltme: import'u sil; çekirdek/yardımcı kod arayüzü (port) iste, uç dosyasında adaptörü oluşturup ver.",
      severity: "error",
      from: { pathNot: UC_DOSYALARI },
      to: { path: ADAPTOR },
    },
    {
      name: "cozulemeyen-modul-yok",
      comment:
        "Çözülemeyen import sessiz yeşile götürür (modül hiç taranmaz). Düzeltme: yolu ya da paket adını düzelt, eksik paketi package.json'a ekle; sanal modül (astro:*, cloudflare:*) ise yalnız SANAL_MODUL kalıbıyla dışla.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, pathNot: SANAL_MODUL },
    },
    {
      name: "yetim-modul-yok",
      comment:
        "Ne import edilen ne import eden modül yetimdir: ölü kod ya da bağlanmamış özellik. Uyarı düzeyindedir: .astro dosyalarındaki import'ları depcruise okumaz (docs/adr/0006). Düzeltme: worker/index.ts ya da bir sayfa üzerinden bağla ya da sil.",
      severity: "warn",
      from: { orphan: true, pathNot: YETIM_DISI },
      to: {},
    },
    {
      name: "dongu-yok",
      comment:
        "Döngüsel bağımlılık 0. Düzeltme: döngüyü koparan ortak parçayı (tip, sabit) üçüncü bir modüle çıkar; iki yönlü ihtiyaç varsa birini parametre olarak ver.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "dongu-yok-klasor",
      comment:
        "Klasörler arası döngü yok (örn. worker/core <-> worker/bekleme). Düzeltme: geriye doğru olan import'u sil; paylaşılan parçayı daha alttaki klasöre (worker/core/) taşı.",
      scope: "folder",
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
