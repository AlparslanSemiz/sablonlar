# sablonlar

Yeni ürünlerin tek kaynaktan başladığı [copier](https://copier.readthedocs.io) şablonları. Kurallar: beyin `makine/claude/skills/mimari/` (`temiz-mimari.md`, `kod-kalitesi.md`). Ortak parçalar (11 kural ve eşikler, `esikler.toml`, lefthook, dosya uzunluğu ve sınır betikleri, kapı uyumu ve mimari denetim betikleri, biome ve jscpd tabanı, gitleaks sürümü, Node sürümü) `ortak/` altında tek kopyadır; yığınlar bunları üretimde alır, elle kopya tutulmaz.

## Yığınlar

| Yığın | Ne için |
|---|---|
| `hono-workers` | Web uygulaması / API (Hono + Cloudflare Workers + D1) |
| `python-cli` | CLI, araç, veri hattı (hedef biçim `seviye=cekirdek`; eski `prototip`/`urun` ağacı dondurulmuş) |
| `vite-react` | Çevrimdışı uygulama (tek HTML); `platform` katmanı (IndexedDB, dosya, bildirim), PWA, isteğe bağlı Tauri masaüstü kabuğu (`masaustu`) |
| `astro-site` | Çok dilli (TR/EN/DE), SEO'lu, çerezsiz içerik sitesi: Astro (statik) + Cloudflare Worker (güvenlik başlıkları, e-postasız iletişim formu); seçmeli modüller `blog`, `waitlist`, `alt-alan` |
| `godot-oyun` | Mobil öncelikli oyun: Godot 4.8, tek koddan Android, Windows (Steam yolu), Linux ve web; dikey/yatay düzen tek dosyada; hazır kabuk (menü, duraklatma, ayarlar, kayıt, TR/EN); statik tipli GDScript, GUT 9.7.1, belirlenimci robot oyuncu, bozma testi (gdmutant), iki yönde ekran görüntüsü, gdformat/gdlint ve ölçüm kapıları; ayrı repo ya da Lonca içinde (`yer`); itch.io butler komutu (yalnız `yayinla --onayla` ile elle; CI'da yayın yok). İlham ve kaynaklar: `docs/ilham/godot-oyun.md` |
| `ts-kutuphane` | npm'de yayımlanan, yalnız ESM TypeScript kütüphanesi: düz `tsc` derleme, vitest, `publint --strict` + are-the-types-wrong paket doğrulaması, `npm version` ile sürüm, yalnız elle tetiklenen yayın (npm trusted publishing, provenance); `mcp` profili: resmî MCP SDK v2 sunucusu |
| `hono-ssr` | Dinamik web / tam yığın: Hono SSR (`hono/jsx`) + Workers + D1 (AB); e-posta/parola girişi, D1 oturumları, JS'siz formlar (PRG), CSRF, hız sınırı; Playwright e2e (JS açık/kapalı). Seçim ve kaynaklar: `docs/ilham/fullstack-web.md` |

Yığına bağlı seçmeli parçalar (`copier` soruları `profiller`, `moduller`, `masaustu`):

| Yığın | Soru | Seçenekler |
|---|---|---|
| `hono-workers` | `profiller` | `zamanli` (scheduled handler, Telegram/Discord webhook ucu, idempotency; CPU sınırı ve hesap başına 5 cron notu), `llm` (tek sağlayıcı portu, sürümlü istem dosyaları, CI'da eval seti ve eşiği, sert bütçe kesici, şemayla doğrulanan çıktı), `veritabani` (Drizzle şeması → tip, wrangler SQL göçleri, göçsüz şema değişikliği ve göç düzenlemesi kırmızı (ileri-only), tohum, `wrangler d1 export` yedeği, Time Travel notu; ADR 0012) |
| `python-cli` | `profiller` | `llm` (aynı profil, Python), `belge` (git'te JSON kayıtlar -> türetilmiş SQLite, PDF/metin ayrıştırma portu, altın testler, baskı adaptörü portu), `veritabani` (SQLAlchemy 2 + Alembic, `alembic check` kapısı, ileri-only, tohum, SQLite yedeği; ADR 0013) |
| `ts-kutuphane` | `profiller` | `mcp` (resmî `@modelcontextprotocol/server` v2: zod şemalı araç ve kaynak, stdio `bin` + isteğe bağlı yerel durumsuz Streamable HTTP (Host/Origin denetimli), `tools/list` anlık görüntülü araç sözleşme testi, MCP Inspector komutları, RISKS.md'de istem enjeksiyonu/araç zehirleme/izin notları) |
| `astro-site` | `moduller` | `blog` (içerik koleksiyonu, RSS), `waitlist` (Turnstile + D1 AB jurisdiction + çift onay + silme; ödeme yok), `alt-alan` (`alt_alan` öneki, ikinci custom_domain) |
| `vite-react` | `masaustu` | `evet`: `src-tauri` ince kabuk, resmî `tauri-plugin-updater`, 3 işletim sistemli sürüm iş akışı (etiketle; `SHA256SUMS`, `.sig`, `latest.json`) |

Yığın dışı seçim (ör. `python-cli` + `zamanli`, `hono-workers` + `belge`) `copier` tarafından reddedilir.

## Yeni ürün açmak

Gerekli: `uv` (copier `uvx` ile gelir; sürüm `copier.yml` içindeki `_min_copier_version`).

```sh
uvx copier@9.19.1 copy gh:AlparslanSemiz/sablonlar ~/dev/urunum
# ya da yerel kopyadan, belirli etiketle:
uvx copier@9.19.1 copy --vcs-ref v0.7.0 ~/dev/sablonlar ~/dev/urunum
```

Sorular:

| Soru | Anlamı |
|---|---|
| `yigin` | `hono-workers`, `python-cli`, `vite-react`, `astro-site`, `godot-oyun`, `ts-kutuphane` ya da `hono-ssr` |
| `ad` | Ürün adı (slug: küçük harf, rakam, tek tire). package.json, pyproject, wrangler adı, depolama anahtarı ve OpenAPI başlığı buradan gelir |
| `ozellik` | İlk özelliğin adı (örnek özellik `links` / `notes` / `tasks` bu adla üretilir) |
| `seviye` | `cekirdek` (yalnız python-cli; yukarıdaki bölüm), `prototip` ya da `urun` (aşağıdaki tablo) |
| `deploy` | Dağıtım/yayın iş akışları üretilsin mi (hono deploy işi, python `surum.yml`, ts-kutuphane elle tetiklenen npm yayını `yayin.yml`) |
| `alan_adi` | hono ve astro-site: üretim alan adı (hono: CORS yalnız bu kökene izin verir; astro-site: canonical, sitemap, wrangler route) |
| `profiller` | hono-workers (`zamanli`, `llm`, `veritabani`), python-cli (`llm`, `belge`, `veritabani`) ve ts-kutuphane (`mcp`): çoklu seçim, öntanım boş |
| `moduller` | astro-site: `blog`, `waitlist`, `alt-alan` (çoklu seçim, öntanım boş); `alt-alan` seçiliyse `alt_alan` (öntanım `app`) |
| `masaustu` | vite-react: Tauri masaüstü kabuğu (öntanım hayır) |
| `yer` | godot-oyun: `ayri-repo` (öntanım) ya da `lonca` (Lonca'da `urunler/<ad, - yerine _>/`; iç içe pyproject, uv.lock, .github, lefthook, `iz/`, `docs/` üretilmez) |
| `uygulama_kimligi` | godot-oyun: Android paket kimliği; mağazada ilk yayından sonra değişmez |
| `web_eslik` | godot-oyun: web'den taşınan oyuna web üreteci, altın kayıt betiği ve eşlik testi (öntanım hayır) |
| `rakip` | godot-oyun: iki kişilik oyuna bilgisayar rakibinin araması, ekranı dondurmayan işçisi ve maçın kaydı ile geri alması (öntanım hayır) |
| `kip_secimi` | godot-oyun: yan yana kip ve zorluk düğmeleri (öntanım hayır) |
| `godot_render` | godot-oyun: `gl_compatibility` (öntanım; web dahil her hedefte aynı görüntü), `mobile` (Vulkan) ya da `forward_plus` (gelişmiş 3D ışık) |
| `itch_hedef` | godot-oyun: butler hedefi `kullanici/oyun`; öntanım `‹itch-kullanici›/<ad>` yer tutucusu, doldurulana kadar `yayinla` reddeder |
| `ana_dil`, `site_sorumlu`, `site_adres` | astro-site: ana dil (hreflang x-default), Impressum/Datenschutz sorumlusu ve adresi. Öntanım `‹...›` yer tutucusudur; şablonda gerçek kişisel bilgi yoktur ve `mimari_denetim` yer tutucuyu (ve wrangler'daki gerçek `account_id`/`database_id` ile gerçek e-posta desenini) kırmızı sayar |
| `ci_surum` | Ürün CI'sinin çağırdığı iş akışlarının şablon etiketi (öntanımlı `v0.6.0`; `@main` kullanılmaz; v0.6.0 iş akışları üründe `scripts/arac.py` ve `scripts/ci_adim.py` ister) |

Cevaplar ürünün `.copier-answers.yml` dosyasına yazılır; bu dosya silinmez ya da elle düzenlenmez.

## Çekirdek (seviye `cekirdek`)

Hedef biçim: Python + uv. `python-cli` yığını budanıp `cekirdek` seviyesi oldu; tek kaynak `yigin/cekirdek/` (copier: `yigin=python-cli`, `seviye=cekirdek`). İçerik: uv (kilitli), görev girişi `betikler/gorev.py`, kapılar (`lint`, `ruff-taban`, `sinir`, `uzunluk`, `karmasiklik`, `tip`, `kisisel-veri`, `gitleaks`, `katalog`, `belge-kontrol`, `test`), iz adım günlüğü (`iz/`), karar kayıtları (`docs/adr/`, karar başına bir dosya; araç ve kapı yok), argparse CLI iskeleti (`src/<paket>/`, katman `cli > selam`) ve walking skeleton testi (`testler/uctan_uca`: şablondan üretilen repoda ilk günden yeşil tek uçtan uca yol). Kurulum ve kapı: `python3 betikler/gorev.py kur` ve `.venv/bin/python betikler/gorev.py kontrol`. `kur`, `builtalready` komutu makinede kuruluysa (yazmadan önce hazır aracı arayan araç) Claude Code becerisini ve oturum kancalarını ürünün `.claude/` klasörüne yazar; komut yoksa ya da hata verirse kurulum yine tamamdır. `kur` ayrıca `lefthook` kuruluysa push öncesi kancayı yazar (`lefthook.yml`: her `git push` önce `kontrol` koşar); süre 15 saniyeyi geçer ve kısaltılamazsa sökülür. Tedarik zinciri: `exclude-newer = "7 days"` ve Dependabot `cooldown` 7 gün; bilinen açıklar `gorev.py denetim` ile (ağ ister, `kontrol` dışında). Bekleme ayda birden çok elle istisna isterse gözden geçirilir. `.claude/` üründe commit edilir. Ölçüt: bu ürünlerin oturumlarından `builtalready history`de arama görünüyor mu; üç ürün sonra hiç yoksa adım sökülür.

Görev ve kapı adlarının kaynağı atölyedir (`maarif-fizik/betikler/gorev.py`). Adlar `ortak/adlar.toml` sözlüğünde atölyedeki karşılıklarıyla durur; `ortak/betikler/test_adlar.py` üretilen `gorev.py`'yi (atölye dosyası bulunursa onu da) bu sözlükle karşılaştırır, `test_cekirdek.py` üretilen çekirdekte `kur` + `kontrol` yeşil mi diye koşar. Yeni ad önce atölyede açılır, sonra sözlüğe yazılır.

Belgeleme (G2.2) ve adım kataloğu (G2.4) çekirdekte: `kayit/adimlar.toml` kataloğu (`gorev.py katalog`, `gorev.py adim <ad>`), README adım tablosu ve komut listesi cog ile koddan üretilir (`gorev.py belge`; bayatsa `belge-kontrol` kırmızı, `kontrol` içinde), `testler/belge` komut ve yol varlık testi, görev rehberi `docs/rehber/`.

**Dondurulanlar.** Kullanılmayan yığınlar (`hono-workers`, `vite-react`, `astro-site`, `ts-kutuphane`, `hono-ssr`), `python-cli` profilleri (`llm`, `belge`, `veritabani`) ve eski `python-cli` ağacı (`prototip`/`urun` seviyeleri, `scripts.gorev`) silinmedi, dondurulmuştur: bakım yok, yeni özellik yok, yalnız güvenlik düzeltmesi. Dondurma dalı ya da etiketi önerisi Alp kararındadır; o zamana kadar dosyalar yerinde kalır ve kombinasyon testleri koşmaya devam eder. En yeni bağımlılıklarla `duman` koşusu elle başlatılır; yığın yeniden bakıma alınınca zamanlama geri açılır. `godot-oyun` 26.12.2026'da yeniden bakıma alındı: Lonca oyun kolunun başlangıç şablonudur.

## Lonca içinde oyun

```sh
cd ~/dev/lonca
uvx copier@9.19.1 copy --defaults --data yigin=godot-oyun --data seviye=prototip --data yer=lonca --data ad=yeni-oyun --vcs-ref v0.9.0 gh:AlparslanSemiz/sablonlar urunler/yeni_oyun
uv run python -m urunler.yeni_oyun.arac kurulum
uv run python -m urunler.yeni_oyun.arac kontrol
```

Dizin adı Python paketidir: `ad` içindeki `-` dizinde `_` olur. `urunler/__init__.py` Lonca'da vardır.

- **Kayıt:** Lonca her Python modülü için `omurga/kaynaklar.toml`da `[[yazilan]]` ister. `copier copy` her araç modülünün kaydını bu oyunun adıyla sonda basar (kaynak `ortak/lonca-kayit.toml.jinja`); dosyanın sonuna olduğu gibi yapıştır, sonra `uv run cog -r -I . alanlar/yetenekler.md` koş.
- **Şablonun dosyaları elle düzenlenmez:** `kapi` özetlerinden yakalar (`arac/sapma.py`); düzeltme şablona yapılır, `copier update` ile gelir. Liste `python3 betikler/ozet.py` ile yenilenir: `yigin/godot-oyun`da ortak dosya değişince koş, bayatsa `ortak/betikler/test_ozet.py` kırmızıdır. Oyuna özgü ayar oyunun dosyasındadır (denge sınırı `tests/robot/strateji.gd`).

## Seviyeler

| Kapı | `prototip` | `urun` |
|---|---|---|
| lint, tip, sınır, dosya uzunluğu, test | var | var |
| karmaşıklık (≤ 15), parametre (≤ 4), fonksiyon (≤ 50) ve dosya (≤ 300) uzunluğu, iç içe blok (≤ 3) | var | var |
| kopya kod (jscpd, deterministik mod) | var | var |
| kapı uyumu (`scripts/check_gates.py`, kontrol görevinin ilk adımı) ve mimari denetim (CI) | var | var |
| ölü kod (knip / vulture) | yok | var |
| core kapsama eşiği (%80) | yok | var |
| mutasyon (puan ≥ 60, haftalık CI) | yok | var |
| e2e (Playwright + axe; vite-react: ağ kapalı açılış, CSP; astro-site: JS kapalı gezinti, iletişim formu; hono-ssr: kayıt/not/çıkış/giriş JS açık ve kapalı) | yok | var |
| Lighthouse CI bütçesi ve lychee kırık link (yalnız astro-site; `site-denetim.yml`) | yok (dosyası bile üretilmez) | var |
| deploy işi (`deploy=evet` ise) | yok | var |
| haftalık bağımlılık denetimi | yok | var |
| gitleaks (CI ve commit öncesi) | var | var |

Sürüm geçmişi `CHANGELOG.md`'dedir. v0.4.0 ile gelen kapılar bir sonraki bölümdedir.

Eşik sayılarının tek kaynağı `ortak/esikler.toml`'dur; yapılandırmalar bundan üretilir. Üründe `.kapi-esikler.toml` (eşiklerin kopyası) ve `.kapi-taban.json` (bastırma yorumu sayısı: `noqa`, `type: ignore`, `biome-ignore`, `@ts-ignore`) bulunur; `check_gates.py` yapılandırma gevşetilmişse ya da bastırma sayısı tabanı aşmışsa kırar. Pull request'te taban, hedef daldaki `.kapi-taban.json` ile de karşılaştırılır (artış yok). Seçim üretilen `docs/adr/0001-seviye-ve-kapilar.md` dosyasına yazılır. Prototipten ürüne geçmek: `copier update` ile `seviye` cevabını değiştirmek.

## Kapılar (v0.4.0)

Aşağıdakilerin hepsi `npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`) ya da ürün CI'sinin parçasıdır; her biri `betikler/kir/` senaryosuyla bilerek kırılıp kırmızı görülür.

| Kapı | Yığın | Ne denetler |
|---|---|---|
| import-linter `acyclic_siblings`, `protected`, `private_modules` + zorunlu `broken_contract_guidance` | python-cli | `shared` ve `features.*` kardeşleri döngüsüz; adaptörler yalnız `cli` bağlama noktasından (kural 8); `_` modüller kapsüllü; sözleşmede guidance yoksa `check_gates` kırar |
| dependency-cruiser (`depcruise`): adaptör/depo yalnız bağlama noktasından (kural 8), `couldNotResolve`, `no-orphans`, `required` `routes-zod-ister` (kural 5, hono-workers), `circular` + `scope: folder`, her kuralda `comment` | TypeScript yığınları | Çözülemeyen ve yetim modül sessiz yeşil olmaz; `no-orphans` düzeyi yığının ADR'sinde gerekçelidir |
| deptry | python-cli | Bildirilmemiş, kullanılmayan ve geçişli bağımlılık |
| Çakışma kalıntısı (`scripts/kapi_ek.py`; `check_gates` ve lefthook pre-commit) | hepsi | Satır başında `<<<<<<<`, `>>>>>>>` ve tam 7 karakterlik `=======`; `*.rej`, `*.orig` |
| Worker tip kayması (`worker-configuration.d.ts`, `npm run tipler`) ve `wrangler deploy --dry-run` | hono-workers, astro-site, hono-ssr | Commit'li tip dosyası yeniden üretilip karşılaştırılır; dry-run ağsız; telemetri kapalı |
| OpenAPI anlık görüntüsü (`docs/openapi.json`, `npm run openapi:yaz`) ve oasdiff breaking | hono-workers | Test farkta kırar; PR'da taban daldaki dosyayla `oasdiff breaking --fail-on ERR` (tabanda dosya yoksa mesajla atlanır) |
| Paket boyutu bütçesi: size-limit (`dist`, `dist-tek`) ve worker paketi; eşikler `esikler.toml` `paket_kb`, `worker_kb` | vite-react, hono-workers, hono-ssr | Gevşetilmiş limit KAPI UYUMU KIRMIZI verir |
| actionlint ve zizmor (`--offline`) | kök ve tüm ürünler | İş akışı sözdizimi ve güvenlik bulguları (pull_request_target, SHA'sız eylem, önbellek zehirlenmesi vb.) |
| macOS ad-hoc imza (`signingIdentity: "-"`) | vite-react `masaustu` | `tauri-dogrula` denetler; ayrıntı ürünün README'sinde |

`ortak/betikler/arac.py` (stdlib Python; ürüne `scripts/arac.py` olarak gelir) actionlint 1.7.12, zizmor 1.32.0, oasdiff 1.39.0 ve gitleaks 8.30.1 araçlarını linux-x64 için sürüm ve sha256 sabit indirir (önbellek `${XDG_CACHE_HOME:-~/.cache}/sablonlar-araclar`); sha256 uyuşmazsa çıkış 1, aracın çıkış kodu aynen döner (`python3 scripts/arac.py zizmor --offline ...`). gitleaks sürümü `ortak/gitleaks.env` ile aynı kalır (testli). Sürüm yükseltmek: yeni arşivi indir, `sha256sum` ile hesapla, sürüm ve özeti birlikte değiştir. Renovate bilinçli olarak yoktur (ayrı karar).

## Shell yok, iz bağlı (K36, K37)

Depoda ve üretilen ürünlerde `.sh` ya da `Makefile` yoktur; `betikler/test_gorev.py` bunu istisna listesi **boş** olarak denetler ve iş akışlarında çok satırlı `run:` bloğunu reddeder. Görev ve betikler Python ya da TypeScript'tir; CI'da tek satır çağrı kalır.

Her ürün `ortak/iz`'in kopyasını `iz/` altında taşır (jinja include; tek kaynak, elle tutulmaz): Python yığınları (`python-cli`, `godot-oyun`) `iz/*.py`, TS yığınları `iz/*.ts` (Node 24 tip ayıklamayla derlemesiz koşar). Kontrol görevi her kapıyı adım günlüğüne yazar (`.iz/kosular/<koşu>.jsonl`, git dışı) ve sonda zorunlu kapıları arar; kayıtsız ya da kırmızı kapı kontrolü kırmızı yapar:

| Yığın | Görev girişi | Sondaki denetim |
|---|---|---|
| TS (hono-workers, vite-react, astro-site, ts-kutuphane, hono-ssr) | `npm run kontrol` = `node scripts/kontrol.ts <kapılar>` (her kapı `npm run <kapı>`) | `kapilariKos` -> `eksikAdimlar` (TS `iz kontrol` eşi; `node iz/cli.ts kontrol --gerekli ...`) |
| python-cli, godot-oyun | `uv run python -m scripts.gorev kontrol` | `python -m iz kontrol --kosu <koşu> --gerekli <kapılar>` |

Karar defteri `iz/defter.jsonl` (dondurulmuş yığınlar; çekirdekte yok) ürünlerde boş başlar ve `copier.yml` `_skip_if_exists` ile güncellemede ezilmez; `iz` kapısı hash zincirini doğrular. Defter yazımı kilitlidir (Python `fcntl.flock`, Windows'ta `msvcrt`, TS `O_EXCL` kilit dosyası `iz/defter.jsonl.kilit`); iki dilde eşzamanlı yazma testi vardır. Ayrıntı: `ortak/iz/README.md`.

## Şablon düzeltmelerini almak (`copier update`)

Ürün git altında ve temiz olmalıdır. Şablonda yeni etiket çıktığında:

```sh
cd ~/dev/urunum
uvx copier@9.19.1 update --vcs-ref v0.7.0 --data ci_surum=v0.7.0
```

Şablonun değişen dosyaları üründeki yerel değişikliklerle birleştirilir. Çakışma olursa dosyada `<<<<<<<` işaretleri (ya da `.rej` dosyası) kalır; elle çözülür, işaretler temizlenir, sonra `npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`) koşulur ve commit atılır. `ci_surum` cevabı kendiliğinden değişmez; `--data ci_surum=<etiket>` ile CI'nin çağırdığı iş akışı etiketi de yükseltilir. Güncelleme bitince copier `_message_after_update` mesajını basar: `npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`) çalıştır; tip ya da openapi farkında `npm run tipler` / `npm run openapi:yaz` ile üretilen dosyaları yenile.

Çekirdek ürünlerde karar defteri v0.7.0'da kalktı: güncelleme `iz/defter.py`yi siler, `iz/defter.jsonl` olduğu gibi kalır ama artık doğrulanmaz. Yeni kararlar `docs/adr/` altına yazılır; `iz.ekle` ya da `iz.dogrula` çağıran ürün kodu varsa kaldırılır.

Çekirdek ürünlerde ajan kaydı v0.8.0'da kalktı: güncelleme `ajan/` klasörünü siler, `.cache/ajan/` altındaki kayıtlar kalır ve git dışı kalmayı sürdürür (`.cache/` `.gitignore`da); gerekmiyorsa silinir. `.claude/settings.json`a `-m ajan kanca` komutu elle eklendiyse silinir; kalırsa her alt ajan bitişinde zararsız bir hata verir.

`copier.yml`'deki `_migrations` bugün boş bir listedir (yorumlu örnek iskeleti içerir). Sürüm geçişi komut gerektirirse oraya eklenir; komut çalıştıran geçiş copier'da `--trust` ister, çünkü kullanıcının makinesinde şablonun yazdığı komutu çalıştırır. Bu yüzden `--trust` yalnız şablon kaynağına güvenildiğinde ve geçiş listesi okunduktan sonra verilir; şu anda gerekmez.

Kök `python3 betikler/gorev.py kontrol` bunu her kombinasyonda dener (`gorev.py dene` `onceki` adımı): kökteki son etiketten (v0.3.0) geçici klonda ürün üretilir, çalışma ağacı yalnız o klonda geçici yerel etiketle (`ci_surum`) işaretlenir, `copier update` koşar; çakışma işareti ve `.rej` kalmamalı, `_commit` o etiket olmalı, `worker-configuration.d.ts`, `docs/openapi.json`, `.size-limit.json` çakışmasız eklenmeli, `check_gates` ve `mimari_denetim` yeşil kalmalıdır. Kökte etiket oluşmaz; etiket yoksa ya da son etiket `ci_surum`a eşitse adım mesajla atlanır.

### godot-oyun: v0.9.0'a geçiş

Kendi oyununu yazmış ürün `copier update` sonrası sırayla:

1. Çakışmada şablonun dosyasında (`.sablon-ozet.toml`da adı olan; Lonca'da `arac/`) geleni, oyunun dosyasında kendininkini al; `project.godot`, `varliklar.toml` ve README elle birleşir. Eski ağacın artık istenmeyen dosyalarını sil.
2. Gelen `oyun.toml`a **kendi** değerlerini yaz (ad, kimlik, sürüm; mağazaya yüklenmişse sürüm kodu). Bilgisayarda oyuncunun kayıt klasörü adla birlikte değişir: `ad`ı şimdiki `config/name` ile aynı tut.
3. `export_presets.cfg` çakışırsa gelen sürümü al, sonra `ayar` koş.
4. Oyunun kendi `class_name KareSayaci`, `Parmak`, `Gecis` ya da `Canlilik` dosyası varsa **önce sil ya da adını değiştir**: şablon aynı adları getirir, Godot aynı adlı iki sınıfta bütün projeyi derlemez.
5. `Input.vibrate_handheld` yerine `Titretici.vur`, `Ayarlar.DILLER` yerine `Ayarlar.diller`.
6. `SesHavuzu`, `SesUretici`, `Sacinti`, `SacintiBicimi`, `Sarsinti` ve `Tane` kalktı: yerlerine `KabukSesi`, dosya sesleri ve Juicee efektleri (örnek `src/ana/tepki.gd`). Kendi benzer sınıfın varsa kalabilir. `oyun.toml` `[eklentiler]`e `gecis`, `juicee` ve `sound_manager` için `"hep"` yaz, `varliklar.toml`a gelen `[[eklenti]]` ve ses kayıtlarını al, `acilis.tscn`ye `tik` ver.
7. `icon.svg`yi 108 birimlik iki katmana böl; `ikon` koş ve `build/ikon/`a bak.
8. `magaza/*.toml` ve `tests/robot/magaza_anlari.gd` bir kez gelir: anları kendi kural sınıfınla yaz. Ana sahnenin `guvenli_oku` değişkeni yoksa ekle.
9. `kapi` "şablonun dosyası" diyorsa: kendi değişikliğin duruyorsa şablondakini geri al ya da `oyun.toml` `[sapma]`ya nedenini yaz.
10. `oyun.toml` `[parcalar]`a `gunluk = false` ekle, `ayar` koş. Oyunun yeni tur düğmesini `yeni_tur_iste`ye bağla. `src/ana/ogretme_adimlari.gd` bir kez gelir: `ana.gd`de `_ogretme`yi kur (örnekteki gibi) ya da adımları boş bırakıp `test_ogretme.gd`yi sil.
11. `kontrol`.

### godot-oyun: v0.10.0'a geçiş

1. `src/his`te yeni sınıf adları var: `rakip` cevabı evetse `Arama` ve `RakipIsci`, `kip_secimi` evetse `KipSecici`. Oyunun aynı adlı kendi dosyası varsa güncellemeden **önce** sil (yukarıda 4. madde).
2. `test_yazi.gd` kırmızıysa oyunun yazı tipi yedi dilin harflerini taşımıyordur: `palet.tres`teki yazıya `latin-ext` dosyasını `fallbacks` olarak ekle.
3. İki kişilik oyunda kurala `kazanan() -> int` ekle; robot kazanma paylarını yazar.

### godot-oyun: v0.11.0'a geçiş

`rakip` cevabı evetse oyunun kendi `class_name Mac` sınıfı şablonunkiyle çakışır: güncellemeden **önce** adını değiştir (ör. `SatrancMaci extends Mac`) ve ortak yarısını sil; kalan dört işlev `src/mantik/mac.gd`nin başında yazar. Kayıt biçimi aynıdır.

## Yeniden kullanılır iş akışları

Ürünlerin `ci.yml` dosyası bunları `AlparslanSemiz/sablonlar/.github/workflows/<ad>.yml@<etiket>` ile çağırır:

| İş akışı | Girdi | İş |
|---|---|---|
| `node-kontrol.yml` | `e2e` (bool), `openapi` (yol; öntanımlı boş) | `npm ci --ignore-scripts`, `check_gates` + `mimari_denetim` (ayrı adım; PR'da `--onceki-taban`), actionlint + zizmor (`scripts/arac.py`), `openapi` doluysa PR'da `oasdiff breaking` (`scripts/ci_adim.py oasdiff`), `npm run kontrol`, isteğe bağlı e2e; hatada rapor artifact'i |
| `python-kontrol.yml` | yok | `uv sync --locked`, `check_gates` + `mimari_denetim` (ayrı adım; PR'da `--onceki-taban`), actionlint + zizmor (`scripts/arac.py`), `npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`) |
| `mutasyon.yml` | `tur` (node, python) | StrykerJS ya da mutmut; puan eşiğin altındaysa kırmızı |
| `denetim.yml` | `tur` (node, python) | `npm audit --omit=dev` ya da `pip-audit` (haftalık çağrılır) |
| `sir.yml` | `arac` (öntanımlı `scripts/arac.py`) | gitleaks CLI (`arac.py gitleaks`, sha256 doğrulamalı), `gitleaks git`, tam geçmiş |

Her `run:` tek satırdır (K36); çok adımlı iş (`check_gates` taban karşılaştırması, oasdiff tabanı) ürünün `scripts/ci_adim.py` görevindedir (`kapi`, `oasdiff`). Hepsi `ubuntu-24.04`, `timeout-minutes`, `persist-credentials: false`, `contents: read` kullanır; eylemler SHA'ya sabittir. Ürün `ci.yml` dosyaları bu iş akışlarını etiketle (`@v0.4.0`) çağırır; etiket kendi şablon deposumuzundan olduğu için SHA yerine etiketle sabitlenir ve zizmor `unpinned-uses` bulgusu satır içinde gerekçesiyle bastırılır. hono-workers `ci.yml` `openapi: docs/openapi.json` verir.

## Kombinasyonlar ve kapı kırma

Üretilen her kombinasyon bir dosyadır: `betikler/kombinasyonlar/<ad>.yml` (`yigin`, `seviye` ve diğer `copier` cevapları;
`copier --data-file`). Yeni yığın, profil, modül ya da soru eklemek kök kabulü genişletir: yeni kombinasyon dosyası eklenir,
kök `python3 betikler/gorev.py kontrol` ve kök CI matrisi (`.github/workflows/ci.yml`, dizini okuyup `fromJSON` ile matris kurar; elle liste yok) onu
kendiliğinden alır. Mevcut kombinasyonlar: her yığın x iki seviye (ts-kutuphane yalnız prototip: kütüphane ve `mcp`), hono `zamanli`/`llm`/`veritabani`, python `llm`/`belge`/`veritabani`, astro `blog,waitlist,alt-alan`,
vite-react `masaustu`, `ts-kutuphane-prototip`, `ts-kutuphane-prototip-mcp`, `godot-oyun-prototip`, `godot-oyun-prototip-web`, `godot-oyun-prototip-lonca` (Godot gerektiren test, duman, robot ve dışa aktarım makinede `godot`/`godot4` ya da `GODOT` yoksa
açık `atlandı: godot yok` mesajıyla atlanır; varsa gerçekten koşar, Linux, Windows ve web dışa aktarılır ve `yayinla`nın yer tutucu hedefi reddettiği sınanır).

`python3 betikler/gorev.py dene <yigin> <seviye> --veri-dosyasi <dosya>` bir kombinasyonu geçici dizinde üretir, kurar, ürün
kontrol görevini (`npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`)) (ilk adım `check_gates`) koşar ve (urun seviyesinde) kapıları **bilerek kırar**; sonda `copier update`
(yalnız `DUZELTME.md` ve answers gelmeli) ve eski-cevap denemesi (yeni soru anahtarları silinmiş answers ile update yeni profil/modül
dosyası eklemez, `site.config.json` kullanıcı değerlerini ezmez) koşar.

Kapı kırma protokolü (`betikler/kir/`):

- `betikler/kir/<yigin>.py` ana betik; `betikler/kir/<yigin>.<ek>.py` eklenti (profil, modül ya da özellik başına); `ortak.<ek>.py` her yığına. Hepsi stdlib Python'dur (K36); `gorev.py` yalnız `.py` kabul eder. Senaryo listesi `betikler/kir_liste_altin.json` altın dosyasıyla korunur (her kombinasyonun cevaplarıyla `liste` çıktısı; `test_gorev.py`).
- `<betik> liste [<urun>]` her satırda `ad|komut|regex` basar; üç alan da zorunludur. Kapı **yalnız** regex'le eşleşen çıktıyla
  kırmızıysa geçerlidir (başka nedenle kırmızı sayılmaz); `<betik> uygula <ad> <urun>` bozmayı üründe uygular, geri almayı
  çağıran yapar (git); geri alınınca kapı yeşile dönmelidir.
- Eklentinin `liste <urun>` çıktısı ürünün `.copier-answers.yml` dosyasına bakar: profil/modül seçili değilse **boş** basar.
- `ortak/betikler/kombinasyon.test.mjs` kombinasyon dosyalarını ve kir betiklerini yapısal denetler (biçim, geçerli regex,
  eklenti boş/dolu davranışı); geçersiz yığın/profil kombinasyonunun `copier` tarafından reddedildiğini sınar.

## Bu repoda geliştirme

```sh
python3 betikler/gorev.py ortak-test   # node ve Python (unittest) ortak betik testleri, ortak/iz (pytest + vitest + tsc)
python3 betikler/gorev.py kontrol      # ortak-test + betikler/kombinasyonlar/*.yml: üret, kontrol et, kapıları kır, copier update ve eski-cevap dene (--j 3 paralel; --kombinasyon <ad> tek kombinasyon)
python3 betikler/gorev.py e2e          # vite-react, astro-site ve hono-ssr urun: Playwright (axe, CSP; ağ kapalı / JS kapalı)
python3 betikler/gorev.py kombinasyonlar   # kombinasyon adlarını yazdırır (--json: CI matrisi)
python3 betikler/gorev.py uret vite-react urun /tmp/urunum
# tek kombinasyon:
python3 betikler/gorev.py kontrol --kombinasyon astro-site-urun
```

Üretimler varsayılan 3 paralel koşar (`--j`). Kök CI aynısını dizinden okunan matrisle yapar, ayrıca `node --test ortak/betikler`, `python3 -m unittest discover -s ortak/betikler`, `ortak/iz` Python ve TS testleri, actionlint ve zizmor (`ortak/betikler/arac.py`), `sir.yml` ve e2e işi çalışır. Kombinasyon matrisi ve e2e yalnız PR'da ve yalnız PR'ın dokunduğu yığınlar için koşar (`gorev.py kombinasyonlar --degisen-taban`; `ortak/`, `betikler/`, `copier.yml` ya da `.github/` değişirse hepsi, yalnız belge değişirse hiçbiri); `main`'e push'ta yalnız ortak testler ve sır taraması koşar. `.github/workflows/duman.yml` yalnız elle (`workflow_dispatch`) koşar, PR'ı engellemez: her kombinasyonu en yeni bağımlılıklarla (`gorev.py dene --adim uret,guncelle,kur,kontrol`; `npm update` / `uv lock --upgrade` + `uv sync`) üretip `npm run kontrol` (python-cli: `uv run python -m scripts.gorev kontrol`) koşar; hata iş kırmızısıyla bildirilir. Commit öncesi gitleaks için `lefthook install`.
Tauri'nin yerel derlemesi (Rust araç zinciri) ağır olduğu için kök kabulde yoktur: `masaustu=evet` için yalnız TypeScript tarafı ve
yapılandırma doğrulaması (`tauri-dogrula.mjs`) koşar; `tauri build` etiketli sürüm iş akışında koşar (ürünün ADR 0010'u).

## Secret ve değişken adları

Hiçbir değer şablonda ya da üründe yazılı değildir; yalnız adlar. Gerçek değerler Alp'in hesaplarında tutulur.

| Ad | Yığın | Nerede | Ne için |
|---|---|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | hono-workers, astro-site, hono-ssr | GitHub Secret | `wrangler deploy` (deploy işi `CF_ENABLED=true` olana dek kapalı) |
| `CF_ENABLED` | hono-workers, astro-site, hono-ssr | GitHub Variable | `true` değilse deploy işi atlanır |
| `CONTACT_TO` | astro-site | Worker secret | İletişim formunun e-postasının gideceği Email Routing'de doğrulanmış adres |
| `TURNSTILE_SECRET_KEY` | astro-site | Worker secret | Turnstile sunucu doğrulaması (site anahtarı `PUBLIC_TURNSTILE_SITEKEY` herkese açık derleme değişkenidir) |
| `PUBLIC_CF_ANALYTICS_TOKEN` | astro-site | `.env.production` (sır değil) | İsteğe bağlı çerezsiz analitik; boşsa yüklenmez |
| LLM sağlayıcı anahtarı (`llm` profili; ad ürünün README'sinde) | hono-workers, python-cli | Worker secret / ortam | Yalnız secret olarak verilir; testte sahte sağlayıcı kullanılır, ağ yoktur |
| Zamanlı iş webhook sırları (`zamanli` profili; adlar `.dev.vars.example`'da) | hono-workers | Worker secret | Telegram ve/veya Discord bildirimi |
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | vite-react (`masaustu`) | GitHub Secret | Updater imzası; iş akışında yalnız `secrets`'tan okunur |
| `TAURI_UPDATER_PUBKEY` | vite-react (`masaustu`) | GitHub Variable | Updater genel anahtarı (sır değil) |

## Sürüm çıkarma ve elle adımlar

1. Sürüm çıkarma (ajan yapar, Alp'ten etiket istenmez): PR'da `CHANGELOG.md`'nin "Yayımlanmadı" bölümü `vX.Y.Z (tarih)` başlığına çevrilir, birleştirilir, birleşme commit'ine açıklamalı etiket atılır (`git tag -a vX.Y.Z -m vX.Y.Z` ve `git push origin vX.Y.Z`). Etiketsiz `copier copy` son etiketi alır; etiket atılana kadar `main`deki değişiklik yeni ürünlere ulaşmaz. `ci_surum` öntanımı yalnız ürün iş akışları yeni sürümü zorunlu kılınca yükseltilir (etiket atılmadan yükseltilirse yeni ürünlerin CI'si iş akışını çözemez); üründe `copier update --vcs-ref <etiket> --data ci_surum=<etiket>` ile alınır. Kalan maddeler Alp'in elle yapacağı adımlardır.
2. Bu repo özelse: GitHub > Settings > Actions > General > Access bölümünde "Accessible from repositories owned by the user" seçilir; yoksa başka repoların bu iş akışlarını çağırması reddedilir.
3. Yeni bir astro-site ürününde: Cloudflare'de alan adını ekle, Email Routing'de alıcı adresi doğrula ve `CONTACT_TO`, `TURNSTILE_SECRET_KEY` secret'larını `wrangler secret put` ile ver; Impressum/Datenschutz bilgilerini (`site.config.json`) doldur; `waitlist` seçildiyse göçü uygula (`wrangler d1 migrations apply <ad>-bekleme --remote`) ve gönderen alan adını Email Sending'de doğrula.
4. Yeni bir hono-ssr ürününde: her ortam için `npx wrangler d1 create <ad>-db[-staging|-production] --jurisdiction eu`, kimlikleri `wrangler.jsonc` `database_id` alanlarına yaz, Rate Limiting `namespace_id` sayılarını hesapta benzersiz seç; ücretsiz planda giriş/kayıt CPU sınırını aşabilir (ürünün ADR 0003, `RISKS.md`).
5. `masaustu=evet` bir üründe: imza anahtarını üret, `TAURI_SIGNING_PRIVATE_KEY` ve `..._PASSWORD` secret'larını ve `TAURI_UPDATER_PUBKEY` değişkenini ver. **İmzasız sürüm uyarısı:** sürümler işletim sistemi kod imzası taşımaz (SmartScreen/Gatekeeper uyarır); bu, updater imzasından ayrıdır. Ayrıntı: ürünün README'si ve ADR 0010.

## Lisans

MIT, Alparslan Semiz (`LICENSE`).
