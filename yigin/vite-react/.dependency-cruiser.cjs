/**
 * Temiz mimari sınırları (docs/MIMARI.md). Derleme geçsin diye gevşetilmez.
 * Her kuralın `comment` alanı düzeltme yönünü söyler; scripts/sinir.mjs ihlalle birlikte yazar.
 * Kural seçimi ve düzeyler: docs/adr/0011-mimari-kurallar-arac.md.
 */
// Adaptörler: tarayıcı/Tauri depolama ve platform kodu. Yalnız src/app/compose.ts bağlar (kural 8).
const ADAPTOR = ["^src/platform/", "^src/features/[^/]+/[^/]*-store\\.ts$"];
// Yetim denetiminin dışı: testleri, tip bildirimlerini ve yapılandırma dosyalarını kimse import etmez.
const YETIM_DISI = [
  "\\.(test|spec)\\.tsx?$",
  "\\.d\\.ts$",
  "(^|/)[^/]+\\.config\\.(ts|js|mjs|cjs)$",
  "(^|/)\\.[^/]+\\.(js|cjs|mjs)$",
];
// Sanal modüller (virtual:pwa-register gibi) diskte dosya değildir: çözülemeyen sayılmaz.
const SANAL_MODUL = "^virtual:";

module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Döngüsel bağımlılık 0 olmalı. Düzeltme: döngüyü koparan ortak parçayı (tip, sabit) üçüncü bir modüle çıkar; iki yönlü ihtiyaç varsa birini parametre ya da port ile ver.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-circular-folders",
      severity: "error",
      comment:
        "Klasörler arası döngü yok (örn. shared <-> features): yön app -> platform -> features -> shared. Düzeltme: geriye doğru olan import'u sil; paylaşılan parçayı daha alttaki klasöre (shared/) taşı.",
      scope: "folder",
      from: {},
      to: { circular: true },
    },
    {
      name: "core-is-pure",
      severity: "error",
      comment:
        "core.ts, use-cases.ts ve yedek.ts React, react-dom ya da tarayıcı depolama adaptörlerini import etmez (kural 1, 2, 4). Düzeltme: gereken yeteneği portlar.ts'teki bir arayüz olarak iste; uygulamasını platform/ ya da *-store.ts'e yaz, src/app/compose.ts'te bağla.",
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
      comment:
        "Özellikler birbirinin içine girmez; ortak kod shared/ altında (kural 9). Düzeltme: ortak parçayı src/shared/'a taşı ya da birleştirmeyi src/app/ içinde yap.",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: "^src/features/$1/" },
    },
    {
      name: "features-not-to-app",
      severity: "error",
      comment:
        "Yön app -> features -> shared; ters yön yok. Düzeltme: gereken değeri props ya da port ile al; app/ onu özelliğe versin.",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
    {
      name: "shared-imports-nothing-above",
      severity: "error",
      comment:
        "shared/ features/, platform/ ya da app/ import etmez. Düzeltme: o kodu kullanıldığı katmana taşı; shared/ yalnız bağımlılıksız yardımcıları barındırır.",
      from: { path: "^src/shared/" },
      to: { path: "^src/(features|platform|app)/" },
    },
    {
      name: "features-not-to-platform",
      severity: "error",
      comment:
        "features/ platform/ adaptörlerini import etmez; port features/<ad>/portlar.ts içinde, adaptör platform/ altında, bağlama app/compose.ts içinde (docs/adr/0009). Düzeltme: import'u sil, portu portlar.ts'te tanımla ve adaptörü compose.ts'ten ver.",
      from: { path: "^src/features/" },
      to: { path: "^src/platform/" },
    },
    {
      name: "platform-web-not-to-tauri",
      severity: "error",
      comment:
        "Web adaptörleri Tauri adaptörlerini import etmez (web üretiminde src/platform/tauri yoktur). Düzeltme: seçimi src/app/compose.ts'te yap; ortak kod portlar.ts'te kalsın.",
      from: { path: "^src/platform/web/" },
      to: { path: "^src/platform/tauri/" },
    },
    {
      name: "platform-not-to-app",
      severity: "error",
      comment:
        "Yön app -> platform -> features (yalnız tipler/portlar) -> shared; platform app/ import etmez. Düzeltme: gereken değeri parametre olarak al; compose.ts onu versin.",
      from: { path: "^src/platform/" },
      to: { path: "^src/app/" },
    },
    {
      name: "adapters-only-from-compose",
      severity: "error",
      comment:
        "Adaptörleri (src/platform/**, features/*/*-store.ts) yalnız src/app/compose.ts import eder (kural 8); platform/ kendi içinde serbesttir, testler muaftır. Düzeltme: import'u sil; bağımlılığı bir port (features/<ad>/portlar.ts) olarak iste, compose.ts'te adaptörü oluşturup ver.",
      from: { pathNot: ["^src/app/compose\\.ts$", "^src/platform/", "\\.test\\.tsx?$"] },
      to: { path: ADAPTOR },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      comment:
        "Çözülemeyen import sessiz yeşile götürür (modül hiç taranmaz). Düzeltme: yolu ya da paket adını düzelt, eksik paketi package.json'a ekle; sanal modül (virtual:*) ise yalnız SANAL_MODUL kalıbıyla dışla.",
      from: {},
      to: { couldNotResolve: true, pathNot: SANAL_MODUL },
    },
    {
      name: "no-orphans",
      severity: "error",
      comment:
        "Ne import edilen ne import eden modül yetimdir: ölü kod ya da bağlanmamış özellik. Düzeltme: app/ ya da compose.ts üzerinden bağla ya da sil (test, .d.ts ve yapılandırma dosyaları dışlıdır).",
      from: { orphan: true, pathNot: YETIM_DISI },
      to: {},
    },
    {
      name: "no-test-imports-from-prod",
      severity: "error",
      comment:
        "Üretim kodu test dosyasını import etmez. Düzeltme: test yardımcısını üretim koduna çevir ya da import'u testin içine al.",
      from: { pathNot: "\\.test\\.tsx?$" },
      to: { path: "\\.test\\.tsx?$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    // Sondaki `^\\.{1,2}/`: çözülemeyen göreli import (./yok.ts) includeOnly'ye takılıp sessizce
    // düşmesin, no-unresolvable görsün.
    includeOnly: "^src|^node_modules/(react|react-dom)/|^\\.{1,2}/",
    exclude: { path: "\\.test\\.tsx?$|^src/main\\.tsx$" },
  },
};
