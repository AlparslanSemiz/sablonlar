# Değişiklik günlüğü

Sürümler yeniden eskiye sıralıdır. Ürünler `copier update --vcs-ref <etiket>` ile sürüm alır; ürün CI'sinin
çağırdığı iş akışı etiketi `ci_surum` cevabıdır (README "Şablon düzeltmelerini almak").

## Yayınlanmamış

- Yeni yığın `godot-oyun` (küçük kişisel masaüstü oyunları): Godot 4.7, statik tipli GDScript (`untyped_declaration` ve `unsafe_*` hata),
  GUT 9.7.1 başsız (`--headless --audio-driver Dummy`, önce `--import`), gdformat/gdlint (gdtoolkit 4.5.0), `scripts/gd_olcum.py`
  (fonksiyon uzunluğu, iç içe blok, gdradon döngüsel karmaşıklık; eşikler `esikler.toml`dan), `scripts/kapi.py`, duman (ana sahne 60 kare),
  başsız Linux + Windows dışa aktarım (`export_presets.cfg`), itch.io butler `yayinla` (yalnız yazdırır; `--onayla` ile elle),
  sürüm tek kaynak `project.godot` `config/version`, iz adım günlüğü her görevde ve dışa aktarım çıktılarında. Sorular `godot_render`, `itch_hedef`.
  Kombinasyon `godot-oyun-prototip`; Godot yoksa Godot adımları açık mesajla atlanır. İlham: `docs/ilham/godot-oyun.md`.
- `ortak/iz`: `python -m iz koken` düzeltildi (paket `koken` fonksiyonu modülü gölgeliyordu); CLI testi eklendi.
- Yeni yığın `ts-kutuphane` (npm paketi): yalnız ESM, düz `tsc` derleme (`tsconfig.build.json`), vitest, `npm run paket` = derleme + `publint --strict` + `attw --pack . --profile esm-only` (`npm run kontrol`'ün son adımı), `npm version` + elle CHANGELOG, `deploy` seçiliyse yalnız elle tetiklenen `yayin.yml` (npm trusted publishing/OIDC, provenance; token yok). Kararlar ürünün ADR 0002-0003'ünde.
- `ts-kutuphane` `mcp` profili: resmî MCP TypeScript SDK v2 (`@modelcontextprotocol/server`), zod şemalı araç + kaynak, stdio `bin`, isteğe bağlı yerel durumsuz Streamable HTTP (Host/Origin denetimi, yalnız 127.0.0.1), `docs/mcp-araclar.json` araç sözleşmesi anlık görüntüsü ve bellek içi istemciyle sözleşme testleri, MCP Inspector komutları (`mcp:inspector`, `mcp:araclar`), RISKS.md'de istem enjeksiyonu / araç zehirleme / izin notları (ADR 0004).
- Kombinasyonlar `ts-kutuphane-prototip`, `ts-kutuphane-prototip-mcp`; kabul testi `ortak/betikler/kabul.ts-kutuphane.test.mjs`; ilham araştırması `docs/ilham/ts-kutuphane-mcp.md`.
- Yeni yığın `hono-ssr` (dinamik web / tam yığın): Hono + `hono/jsx` SSR, Cloudflare Workers + D1 (AB), e-posta/parola girişi (PBKDF2-SHA256 WebCrypto, Workers üst sınırı 100000 tekrar), D1'de SHA-256 özetli kayan oturumlar, `__Host-` çerez, CSRF (Origin + SameSite), giriş/kayıt hız sınırı (`GIRIS_SINIRI`), JS'siz formlar (PRG), örnek `notlar` özelliği; vitest birim + kenar (`@cloudflare/vitest-plugin`, gerçek D1 ve hız sınırı), Playwright e2e (JS açık ve kapalı, axe). Kombinasyonlar `hono-ssr-prototip`, `hono-ssr-urun`. Seçim ve kaynaklar `docs/ilham/fullstack-web.md`.
- Kapı kırma betikleri Python olabilir (`betikler/kir/<yigin>[.<ek>].py`; K36): `gorev.py` yorumlayıcıyı uzantıdan seçer; ilk Python betikleri `hono-ssr.py`, `hono-ssr.mimari.py`, `hono-ssr.worker.py`.
- `check_gates` ve `kapi_ek` (Worker boyut bütçesi) `hono-ssr`'ı tanır; kabul testleri yığın listelerine eklendi.
- `veritabani` profili, hono-workers: Drizzle ORM 0.45 (`src/db/sema.ts`, `links` adaptörü Drizzle ile), göçler `wrangler d1 migrations` (elle SQL); `src/db/sema.test.ts` göçleri `node:sqlite`'a uygulayıp şemayla karşılaştırır (göçsüz şema değişikliği kırmızı); `tohum/tohum.sql` + `npm run db:tohum`; `npm run db:yedek` (`wrangler d1 export`, tarihli dosya); Time Travel, jurisdiction ve ücretsiz kota notu README ve ADR 0012'de; `minify: true` (Drizzle +~20 kB gzip, `worker_kb` korunur). `package-lock.json` artık `package-lock.json.jinja` (profil blokları koşullu).
- `veritabani` profili, python-cli: SQLAlchemy 2.1 + Alembic 1.20 (`db/sema.py`, paket içi göçler, `render_as_batch`), `alembic check` testi (göçsüz şema değişikliği kırmızı), `downgrade()` yasak (ileri-only), `db yukselt|tohum|yedek` komutları (SQLite çevrimiçi yedek API'si), ADR 0013; `uv.lock.jinja` profil blokları koşullu.
- Ortak `goc_kapisi.py` (veritabani profili) (`npm run goc` / `scripts.gorev goc`): göç adı `NNNN_ad`, numara boşluksuz, down göçü yok, tabandaki göç değişmez/silinmez.
- Yeni kombinasyonlar `hono-workers-urun-veritabani`, `python-cli-urun-veritabani`.
- İlham ve kaynaklar: `docs/ilham/veritabani.md`.

## v0.5.0 (2026-11-19)

K36 göçü: Make ve shell görev girişleri kalkar; görev girişleri Python ya da TypeScript, testli.

- **Kırıcı:** ürünlerde `make` yok. hono-workers, vite-react, astro-site: `make <ad>` yerine `npm run <ad>` (`make kur` yerine `npm run kur`, `make lint-duzelt` yerine `npm run lint:duzelt`, `make openapi` yerine `npm run openapi:yaz`, `make tipler-kontrol` yerine `npm run tipler:kontrol`). python-cli: `make <ad>` yerine `uv run python -m scripts.gorev <ad>` (`scripts/gorev.py`; `make kurulum` yerine `... gorev kurulum`). Kapı adları ve seviye/profil koşulları aynıdır. `copier update` ürünlerden `Makefile`ı siler; lefthook, CI ve belgelerdeki çağrıları yeni komutlarla değiştirin.
- Kök: `Makefile` ve `betikler/uret-ve-dene.sh` yerine `betikler/gorev.py` (alt komutlar `kontrol`, `ortak-test`, `uret`, `e2e`, `kombinasyonlar`, `dene`); `kontrol` kombinasyonları varsayılan 3 paralel koşar (`--j`), `--kombinasyon <ad>` tek kombinasyon seçer. Birim testleri `betikler/test_gorev.py`.
- `ortak/iz/` (K37): bağımlılıksız iz kütüphanesi, Python + TypeScript eş uygulama; adım günlüğü, hash zincirli karar defteri, köken kartı, maskeleme, altın dosyalı çapraz test.
- `--kombinasyon` tekrarlanabilir.
- `check_gates` uzunluk sınırlarını `Makefile` yerine `scripts/gorev.py`den okur.
- Depoda `Makefile` kalmadığı test edilir (`test_gorev.py`); `betikler/kir/*.sh` ve `arac.sh` ayrı işte taşınacak.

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
