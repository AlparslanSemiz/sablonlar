# Değişiklik günlüğü

Sürümler yeniden eskiye sıralıdır. Ürünler `copier update --vcs-ref <etiket>` ile sürüm alır; ürün CI'sinin
çağırdığı iş akışı etiketi `ci_surum` cevabıdır (README "Şablon düzeltmelerini almak").

- `ortak/iz/` (K37): bağımlılıksız iz kütüphanesi, Python + TypeScript eş uygulama; adım günlüğü, hash zincirli karar defteri, köken kartı, maskeleme, altın dosyalı çapraz test.

## v0.4.0 (2026-11-19)

GitHub araştırmasından çıkan kapılar. Her kapı `betikler/kir/` senaryosuyla bilerek kırılıp kırmızı görülür.

- Mimari kurallar araçla denetlenir (temiz-mimari kural 5 ve 8):
  - python-cli: import-linter `acyclic_siblings` (`shared` ve `features.*`), `protected` (adaptörler yalnız `cli` bağlama noktasından), `private_modules`; her sözleşmede `broken_contract_guidance` (`check_gates` varlığını zorunlu tutar, silinirse KAPI UYUMU KIRMIZI).
  - TypeScript (dependency-cruiser): adaptör/depo dosyalarını yalnız bağlama noktası import eder (kural 8; hono-workers, vite-react, astro-site), `couldNotResolve` hata, `no-orphans`, `required` kuralı `routes-zod-ister` (hono-workers; kural 5), `circular` + `scope: folder`; her kuralda düzeltme yönünü veren `comment`.
  - Üretilen kurallar metninde "Araçla denetim" tablosu.
- Çakışma kalıntısı kapısı: satır başında `<<<<<<<`, `>>>>>>>`, tam 7 karakterlik `=======` ve `*.rej` / `*.orig` dosyaları; `check_gates` ve lefthook pre-commit (`scripts/kapi_ek.py`).
- Worker tip kayması (hono-workers, astro-site): `worker-configuration.d.ts` commit'lenir (`npm run tipler`), kontrol yeniden üretip karşılaştırır; `wrangler deploy --dry-run` (ağsız) kontrolde; telemetri kapalı.
- hono-workers: `docs/openapi.json` anlık görüntüsü (`npm run openapi:yaz`), test farkta kırar; PR'da `oasdiff breaking --fail-on ERR` (`node-kontrol.yml` `openapi` girdisi).
- Paket boyutu bütçesi: size-limit (vite-react `dist` ve `dist-tek`), hono-workers worker paketi (`worker-boyutu`); eşikler `esikler.toml` `paket_kb` ve `worker_kb`; gevşetme `check_gates`ta KAPI UYUMU KIRMIZI.
- python-cli: deptry (bildirilmemiş, kullanılmayan, geçişli bağımlılık) `make kontrol`ün parçası.
- İş akışı güvenliği: zizmor (`--offline`) kök CI'da ve `node-kontrol` / `python-kontrol` üzerinden ürünlerde actionlint'in yanında; `ortak/betikler/arac.sh` actionlint 1.7.12, zizmor 1.32.0, oasdiff 1.39.0 araçlarını linux-x64 için sürüm ve sha256 sabit indirir; bulgular düzeltildi (yayın işlerinde `package-manager-cache: false`), kalan bastırma gerekçeli.
- vite-react masaüstü: `tauri.conf.json` macOS `signingIdentity: "-"` (ad-hoc imza), `tauri-dogrula` denetler.
- copier: `_message_after_update`, boş `_migrations` iskeleti, `ci_surum` öntanımlı `v0.4.0`.
- Kök: `uret-ve-dene.sh` `onceki` adımı (son etiketten çalışma ağacına `copier update`), `guncelle` adımı; günlük `duman.yml` (en yeni bağımlılıklarla her kombinasyon, PR'ı engellemez).
- Etiket atılana kadar `v0.4.0`'a bağlı ürün CI'ı çözülemez (README "Alp'in elle yapacağı adımlar").

## v0.3.0 (2026-11-19)

- Yeni yığın `astro-site` (Astro + Cloudflare Worker; modüller `blog`, `waitlist`, `alt-alan`), hono `zamanli`/`llm`, python `llm`/`belge` profilleri, vite-react `platform` katmanı (PWA, isteğe bağlı Tauri masaüstü kabuğu).
- Kombinasyon dizini (`betikler/kombinasyonlar/`) ve kapı kırma eklentileri (`betikler/kir/`); `site-denetim.yml` (Lighthouse CI, lychee).

## v0.2.0 (2026-11-19)

- Deterministik kapılar: Biome, complexipy, jscpd, tek eşik kaynağı `ortak/esikler.toml`, `check_gates` (kapı uyumu) ve `mimari_denetim`; gitleaks CLI + sha256.
- `ci_surum` öntanımlı `v0.2.0`.

## v0.1.0 (2026-11-19)

- copier tek kaynak: `hono-workers`, `python-cli`, `vite-react` yığınları, ortak `ortak/` parçaları, yeniden kullanılır CI (`node-kontrol`, `python-kontrol`, `mutasyon`, `denetim`, `sir`), kök CI ve `make kontrol`.
