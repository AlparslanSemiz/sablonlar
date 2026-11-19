# 0003: Paket doğrulama (publint, attw), basit sürümleme, elle yayın

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Yayımlanan paket geri alınamaz: `npm unpublish` kısıtlıdır ve aynı sürüm numarası bir daha kullanılamaz.
Yanlış `exports`, eksik tip ya da yanlış dosya listesi en sık yayın hatalarıdır ve yerel testte görünmez
(testler kaynağı çalıştırır, paketi değil).

## Karar

- `npm run paket` (`npm run kontrol`'ün son adımı): temiz `dist/` derlemesi, ardından paketlenmiş tarball
  üzerinde **publint --strict** (exports, files, bin, `type` tutarlılığı; uyarı da kırmızı) ve
  **are-the-types-wrong** (`attw --pack . --profile esm-only`: her giriş noktasında tipler Node16/Bundler
  çözümlemesinde bulunur; CJS çözümlemesi bilinçli olarak dışarıda, ADR 0002).
- Sürümleme basit: `npm version patch|minor|major` (package.json + git etiketi) ve elle tutulan
  `CHANGELOG.md`. Semver sözleşmesi `src/index.ts`'in dışa aktardığı adlardır (`src/index.test.ts` listeyi
  sabitler; ad eklemek minor, silmek/değiştirmek major).
- Yayın **yalnız elle**: `.github/workflows/yayin.yml` (`deploy` seçiliyse üretilir) `workflow_dispatch` ile
  koşar, onay girdisi package.json sürümüyle aynı olmalıdır, önce bütün kapılar koşar. Kimlik npm
  **trusted publishing** (OIDC; `id-token: write` yalnız yayın işinde; npm CLI ≥ 11.5.1); uzun ömürlü
  `NPM_TOKEN` yoktur. Provenance bu yolla kendiliğinden üretilir (herkese açık repo ve paket gerekir).
- Yerelde deneme: `npm run yayin:dene` (`npm publish --dry-run`; hiçbir şey yüklenmez).

Bir kez yapılacaklar (elle, geri alınamaz adımlar): npmjs.com'da paket adını al (ilk yayın elle ya da
"pending trusted publisher"), paketin Settings > Trusted publishing bölümüne bu repo + `yayin.yml` +
`npm` ortamını ekle, "Require two-factor authentication and disallow tokens" seç; GitHub'da `npm`
ortamına gözden geçiren (required reviewer) ekle.

## Değerlendirilen seçenekler

- **changesets:** çok paketli repolarda ve ekipte değerli (PR başına değişiklik notu, sürüm PR'ı); tek
  paketli, tek geliştiricili kütüphanede bot ve ek dizin yükü. Ekip büyürse alınır.
- **semantic-release:** commit mesajından otomatik sürüm ve yayın; "yayın geri alınamaz, elle onay" ilkesine
  ters (her birleştirmede yayımlar).
- **`npm version` + elle CHANGELOG + elle yayın iş akışı:** seçildi.
- **`NPM_TOKEN` ile yayın:** sızarsa tarayıcıdan bağımsız yayın yapılabilir; trusted publishing seçildi.

## Sonuçlar

- \+ Paketin tüketiciye göründüğü hali her kontrolde denetlenir; yayın tek tıklık ama bilinçli.
- − CHANGELOG elle tutulur; unutulursa sürüm notu eksik kalır.

## Çıkış planı

changesets eklemek geriye uyumludur (`.changeset/` dizini ve `yayin.yml`'de `changeset publish`).
