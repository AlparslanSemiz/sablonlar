/**
 * Temiz mimari sınırları (docs/MIMARI.md). Derleme geçsin diye gevşetilmez.
 * Her kuralın `comment` alanı düzeltme yönünü söyler; scripts/sinir.mjs ihlalle birlikte yazar.
 * Yön: src/index.ts (genel API) ve src/mcp/ (MCP adaptörü, varsa) -> features/ -> shared/.
 */
// Yetim denetiminin dışı: testleri, tip bildirimlerini ve yapılandırma dosyalarını kimse import etmez.
const YETIM_DISI = ["\\.(test|spec)\\.ts$", "\\.d\\.ts$", "(^|/)[^/]+\\.config\\.(ts|js|mjs|cjs)$"];

module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Döngüsel bağımlılık 0 olmalı. Düzeltme: döngüyü koparan ortak parçayı (tip, sabit) üçüncü bir modüle çıkar.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-circular-folders",
      severity: "error",
      comment:
        "Klasörler arası döngü yok: yön index/mcp -> features -> shared. Düzeltme: geriye doğru import'u sil; paylaşılanı shared/'a taşı.",
      scope: "folder",
      from: {},
      to: { circular: true },
    },
    {
      name: "core-is-pure",
      severity: "error",
      comment:
        "features/*/core.ts MCP SDK'sını, zod'u ya da mcp/ adaptörünü import etmez (kural 1, 2). Düzeltme: girdi ayrıştırmayı kenarda (src/mcp/) yap; çekirdeğe düz veri ver.",
      from: { path: "^src/features/[^/]+/core\\.ts$" },
      to: { path: ["^node_modules/@modelcontextprotocol/", "^node_modules/zod/", "^src/mcp/"] },
    },
    {
      name: "features-are-isolated",
      severity: "error",
      comment:
        "Özellikler birbirinin içine girmez; ortak kod shared/ altında (kural 9). Düzeltme: ortak parçayı src/shared/'a taşı.",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: "^src/features/$1/" },
    },
    {
      name: "shared-imports-nothing-above",
      severity: "error",
      comment:
        "shared/ features/ ya da mcp/ import etmez. Düzeltme: o kodu kullanıldığı katmana taşı.",
      from: { path: "^src/shared/" },
      to: { path: "^src/(features|mcp)/" },
    },
    {
      name: "mcp-yalniz-kendi-icinden",
      severity: "error",
      comment:
        "MCP adaptörünü (src/mcp/**) yalnız src/mcp/ içi import eder (kural 8); genel API (src/index.ts) ve özellikler SDK'yı bilmez, kütüphane MCP'siz kullanılabilir. Düzeltme: import'u sil; MCP bağlamasını src/mcp/sunucu.ts'te yap.",
      from: { pathNot: ["^src/mcp/", "\\.test\\.ts$"] },
      to: { path: "^src/mcp/" },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      comment:
        "Çözülemeyen import sessiz yeşile götürür (modül hiç taranmaz). Düzeltme: yolu ya da paket adını düzelt, eksik paketi package.json'a ekle.",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "no-orphans",
      severity: "error",
      comment:
        "Ne import edilen ne import eden modül yetimdir: ölü kod ya da bağlanmamış özellik. Düzeltme: src/index.ts'ten dışa aktar ya da sil.",
      from: { orphan: true, pathNot: YETIM_DISI },
      to: {},
    },
    {
      name: "no-test-imports-from-prod",
      severity: "error",
      comment:
        "Üretim kodu test dosyasını import etmez. Düzeltme: yardımcıyı üretim koduna çevir ya da testin içine al.",
      from: { pathNot: "\\.test\\.ts$" },
      to: { path: "\\.test\\.ts$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    // Sondaki `^\\.{1,2}/`: çözülemeyen göreli import includeOnly'ye takılıp sessizce düşmesin.
    includeOnly: "^src|^node_modules/(@modelcontextprotocol|zod)/|^\\.{1,2}/",
    exclude: { path: "\\.test\\.ts$" },
  },
};
