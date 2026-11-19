# sablonlar

Yeni ürünlerin tek kaynaktan başladığı [copier](https://copier.readthedocs.io) şablonları. Kurallar: beyin `makine/claude/skills/mimari/` (`temiz-mimari.md`, `kod-kalitesi.md`). Ortak parçalar (11 kural ve eşikler, `esikler.toml`, lefthook, dosya uzunluğu ve sınır betikleri, kapı uyumu ve mimari denetim betikleri, biome ve jscpd tabanı, gitleaks sürümü, Node sürümü) `ortak/` altında tek kopyadır; yığınlar bunları üretimde alır, elle kopya tutulmaz.

## Yığınlar

| Yığın | Ne için |
|---|---|
| `hono-workers` | Web uygulaması / API (Hono + Cloudflare Workers + D1) |
| `python-cli` | CLI, araç, veri hattı |
| `vite-react` | Çevrimdışı uygulama (tek HTML) |

## Yeni ürün açmak

Gerekli: `uv` (copier `uvx` ile gelir; sürüm `copier.yml` içindeki `_min_copier_version`).

```sh
uvx copier@9.19.1 copy gh:AlparslanSemiz/sablonlar ~/dev/urunum
# ya da yerel kopyadan, belirli etiketle:
uvx copier@9.19.1 copy --vcs-ref v0.2.0 ~/dev/sablonlar ~/dev/urunum
```

Sorular:

| Soru | Anlamı |
|---|---|
| `yigin` | `hono-workers`, `python-cli` ya da `vite-react` |
| `ad` | Ürün adı (slug: küçük harf, rakam, tek tire). package.json, pyproject, wrangler adı, depolama anahtarı ve OpenAPI başlığı buradan gelir |
| `ozellik` | İlk özelliğin adı (örnek özellik `links` / `notes` / `tasks` bu adla üretilir) |
| `seviye` | `prototip` ya da `urun` (aşağıdaki tablo) |
| `deploy` | Dağıtım/yayın iş akışları üretilsin mi (hono deploy işi, python `surum.yml`) |
| `alan_adi` | Yalnız hono: üretim alan adı; CORS yalnız bu kökene izin verir |
| `ci_surum` | Ürün CI'sinin çağırdığı iş akışlarının şablon etiketi (öntanımlı `v0.2.0`; `@main` kullanılmaz) |

Cevaplar ürünün `.copier-answers.yml` dosyasına yazılır; bu dosya silinmez ya da elle düzenlenmez.

## Seviyeler

| Kapı | `prototip` | `urun` |
|---|---|---|
| lint, tip, sınır, dosya uzunluğu, test | var | var |
| karmaşıklık (≤ 15), parametre (≤ 4), fonksiyon (≤ 50) ve dosya (≤ 300) uzunluğu, iç içe blok (≤ 3) | var | var |
| kopya kod (jscpd, deterministik mod) | var | var |
| kapı uyumu (`scripts/check_gates.py`, `make kontrol`'ün ilk adımı) ve mimari denetim (CI) | var | var |
| ölü kod (knip / vulture) | yok | var |
| core kapsama eşiği (%80) | yok | var |
| mutasyon (puan ≥ 60, haftalık CI) | yok | var |
| e2e (Playwright + axe, yalnız vite-react) | yok | var |
| deploy işi (`deploy=evet` ise) | yok | var |
| haftalık bağımlılık denetimi | yok | var |
| gitleaks (CI ve commit öncesi) | var | var |

Eşik sayılarının tek kaynağı `ortak/esikler.toml`'dur; yapılandırmalar bundan üretilir. Üründe `.kapi-esikler.toml` (eşiklerin kopyası) ve `.kapi-taban.json` (bastırma yorumu sayısı: `noqa`, `type: ignore`, `biome-ignore`, `@ts-ignore`) bulunur; `check_gates.py` yapılandırma gevşetilmişse ya da bastırma sayısı tabanı aşmışsa kırar. Pull request'te taban, hedef daldaki `.kapi-taban.json` ile de karşılaştırılır (artış yok). Seçim üretilen `docs/adr/0001-seviye-ve-kapilar.md` dosyasına yazılır. Prototipten ürüne geçmek: `copier update` ile `seviye` cevabını değiştirmek.

## Şablon düzeltmelerini almak (`copier update`)

Ürün git altında ve temiz olmalıdır. Şablonda yeni etiket çıktığında:

```sh
cd ~/dev/urunum
uvx copier@9.19.1 update --vcs-ref v0.2.0
```

Şablonun değişen dosyaları üründeki yerel değişikliklerle birleştirilir. Çakışma olursa dosyada `<<<<<<<` işaretleri (ya da `.rej` dosyası) kalır; elle çözülür, işaretler temizlenir, sonra `make kontrol` koşulur ve commit atılır. CI'nin çağırdığı iş akışı etiketi (`ci_surum`) de aynı güncellemeyle yükselir.

## Yeniden kullanılır iş akışları

Ürünlerin `ci.yml` dosyası bunları `AlparslanSemiz/sablonlar/.github/workflows/<ad>.yml@<etiket>` ile çağırır:

| İş akışı | Girdi | İş |
|---|---|---|
| `node-kontrol.yml` | `e2e` (bool) | `npm ci --ignore-scripts`, `check_gates` + `mimari_denetim` (ayrı adım; PR'da `--onceki-taban`), `npm run kontrol`, isteğe bağlı e2e; hatada rapor artifact'i |
| `python-kontrol.yml` | yok | `uv sync --locked`, `check_gates` + `mimari_denetim` (ayrı adım; PR'da `--onceki-taban`), `make kontrol` |
| `mutasyon.yml` | `tur` (node, python) | StrykerJS ya da mutmut; puan eşiğin altındaysa kırmızı |
| `denetim.yml` | `tur` (node, python) | `npm audit --omit=dev` ya da `pip-audit` (haftalık çağrılır) |
| `sir.yml` | yok | gitleaks CLI (sha256 doğrulamalı), `gitleaks git`, tam geçmiş |

Hepsi `ubuntu-24.04`, `timeout-minutes`, `persist-credentials: false`, `contents: read` kullanır; eylemler SHA'ya sabittir.

## Bu repoda geliştirme

```sh
make ortak-test   # node ve Python (unittest) ortak betik testleri
make kontrol      # ortak-test + 3 yığın x 2 seviye üret, kontrol et, kapıları kır, copier update dene
make e2e       # vite-react urun: Playwright (axe, CSP)
make uret YIGIN=vite-react SEVIYE=urun HEDEF=/tmp/urunum
```

Üretimler sırayla koşar (RAM). Kök CI aynısını matrisle yapar, ayrıca `node --test ortak/betikler`, `python3 -m unittest discover -s ortak/betikler`, actionlint ve `sir.yml` çalışır. Commit öncesi gitleaks için `lefthook install`.

## Alp'in elle yapacağı adımlar

1. İlk etiketi atmak: `git tag v0.1.0 && git push origin v0.1.0`. Etiket yokken ürünlerin CI'si `@v0.1.0` iş akışını çözemez; etiket atılana dek ürün CI'si kırmızı kalır. Sonraki sürümlerde `ci_surum` cevabı `copier update` ile yükseltilir.
2. Bu repo özelse: GitHub > Settings > Actions > General > Access bölümünde "Accessible from repositories owned by the user" seçilir; yoksa başka repoların bu iş akışlarını çağırması reddedilir.

## Lisans

MIT, Alparslan Semiz (`LICENSE`).
