# 0002: Yalnız ESM, derleme düz tsc ile

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Kütüphane npm'de yayımlanır; tüketiciler Node 22+ ve paketleyicilerdir. Paketin modül biçimi (ESM, CJS
ya da ikisi) ve `exports` haritası yayımdan sonra değiştirmesi pahalı bir sözleşmedir (1Y). Derleme aracı
seçimi ise ucuz değişir; ama araç sayısı her üründe bakım yüküdür. Node 22.12+ `require(esm)`'i öntanımlı
destekler; CJS tüketiciler ESM paketi doğrudan yükleyebilir.

## Karar

- Paket **yalnız ESM**dir (`"type": "module"`); `exports` haritasında her giriş `types` + `default`
  taşır, `./package.json` da dışa açıktır. `sideEffects: false`. Yayımlanan dosyalar yalnız `dist/`.
- Derleme **`tsc -p tsconfig.build.json`**: `module`/`moduleResolution` `NodeNext` (göreli importlar `.js`
  uzantılı yazılır; Node'un çözdüğü yol derleyicinin denetlediği yoldur), `.d.ts` + `declarationMap`.
  Paketleme (bundle) yoktur: kaynak dosya başına bir çıktı dosyası.
- TypeScript 6'da sabittir (dependabot major'ı yok sayar): TypeScript 7 (Go) JS API'si dependency-cruiser
  ve are-the-types-wrong gibi araçlarla henüz birlikte doğrulanmadı.
- Paket doğrulama ve sürüm: ADR 0003.

## Değerlendirilen seçenekler

- **tsdown (Rolldown):** tsup'ın önerilen halefi; publint/attw tümleşik, ikili (ESM+CJS) çıktı kolay.
  0.x sürümde; yerel ikili (rolldown) bağımlılığı ve d.ts üretiminin TS sürümüne bağlılığı ek risk.
  İkili çıktı ya da paketleme gerekirse ilk seçenek budur.
- **tsup:** README'si bakımın bittiğini ve tsdown'a geçişi söylüyor; seçilmedi.
- **ESM + CJS ikili paket:** "dual package hazard" (iki ayrı modül örneği) ve iki tip kümesi; Node 22+
  `require(esm)` ile gereksiz.
- **Düz tsc, yalnız ESM:** seçildi; ek bağımlılık yok, çıktı kaynağın aynası, hata ayıklaması kolay.

## Sonuçlar

- \+ Derleme zinciri tek araç (zaten tip denetimi için var); çıktı deterministik.
- − Node < 22.12'de CJS tüketici `import()` kullanmak zorunda; tarayıcı için paketlemeyi tüketici yapar.

## Çıkış planı

İkili çıktı gerekirse `tsdown` eklenir; `exports` haritasına `require` koşulu eklenir (geriye uyumlu, minor).
