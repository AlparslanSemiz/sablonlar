# Mimari Karar Belgesi: sablon-python-cli

Tarih: 2026-11-18 · Tür: CLI / araç / veri hattı · Kademe: 1 (prototip / iç araç)

> Bu depo bir şablondur. `{{...}}` ile işaretli yer tutucular, şablondan türetilen projede doldurulur. Kaynaklar: `~/.claude/skills/mimari/` (temiz mimari kuralları, kod kalitesi, ADR şablonu).

## İlkeler

- Varsayılanla başla, kanıtla sap; sapma ADR ister.
- Tek yönlü kapılara zaman harca (veri modeli, depolama), iki yönlülere harcama.
- Önce tek modüler paket. Kurallar yazılı kalmaz, CI'da denetlenir.

## Adım 0: Ürün profili (şablondan türetince doldur)

| Soru | Cevap | Etkilediği karar |
|---|---|---|
| Ürün tek cümlede ne yapıyor? | {{URUN_CUMLESI}} (şablonda: not ekle/listele örneği) | Modül sınırları |
| Ürün türü? | CLI / araç / veri hattı | Varsayılan yığın |
| Kullanıcı kim, ilk yıl kaç kişi? | {{KULLANICI}} (şablonda: tek geliştirici) | Ölçek |
| Başarı ölçüsü ve ilk 3 kalite hedefi? | {{BASARI}}; değiştirilebilirlik, test edilebilirlik, okunabilirlik | Test çıtası |
| Neler yapılmayacak? | {{KAPSAM_DISI}} (şablonda: ağ, sunucu, kimlik, ödeme yok) | Kapsam |
| Web, mobil, masaüstü? SEO? | Hayır, yalnız komut satırı | Arayüz |
| Gerçek zamanlı özellik? | Hayır | — |
| Veri türü ve miktarı? | İlişkisel, küçük; SQLite tek dosya | Veritabanı |
| Uzun süren iş? | {{UZUN_IS}} (şablonda yok) | Pipeline basamağı |
| Dosya yükleme? | Hayır | — |
| Kimlik, roller? | Yok | — |
| Kişisel veri? | {{KISISEL_VERI}} (şablonda yok; olursa sunucu AB, silme akışı) | GDPR |
| LLM kullanımı? | {{LLM}} (şablonda yok) | Eval, bütçe |
| Çevrimdışı çalışmalı mı? | Evet, doğası gereği | Yerel-öncelikli |
| Aylık bütçe? | 0 € | Barındırma |
| Haftalık saat ve ilk sürüm süresi? | {{SAAT}} / {{HAFTA}} | Hazır parça oranı |
| Ne kadar yaşayacak? | {{OMUR}} (şablon: yıllarca; kapılar bu yüzden ilk günden açık) | Kalite çıtası |

## Adım 1: Tek yönlü kapılar

| # | Karar [1Y] | Varsayılan | Seçim | Gerekçe | ADR |
|---|---|---|---|---|---|
| 1 | Amaç ve platform | Profilden | Linux/macOS/Windows komut satırı, Python 3.12 | Ürün türü CLI | 0001 |
| 2 | Veri sınıflandırması, gizlilik | Kişisel veri en aza | Şablonda kişisel veri yok; türetilen proje karar verir | Yer tutucu `{{KISISEL_VERI}}` | |
| 3 | Yığın ve barındırma | Türün referans yığını | Python + uv, paket olarak kurulur; barındırma yok | | 0001, 0002 |
| 4 | Ana veri deposu | SQLite | stdlib `sqlite3`, numaralı SQL göçleri | Tek yazar, küçük veri | 0004 |
| 5 | Kimlik ve yetki | Hazır kütüphane | Uygulanamaz: yerel tek kullanıcılı araç | | |
| 6 | Veri modeli, kimlik, zaman | UUIDv7, UTC | Tamsayı otomatik kimlik (yerel tek dosya), UTC ISO-8601 zaman | UUIDv7 dağıtık yazar için; burada gereksiz | 0004 |
| 7 | Genel API sözleşmesi | REST + OpenAPI | Uygulanamaz; komut satırı sözleşmesi `argparse` yardım metni | | 0002 |
| 8 | Kod ve varlık lisansı | K27 | MIT, varlık yok | | |
| 9 | Yedek, RPO/RTO | Günlük dışa aktarım | Ertelendi: şablonda gerçek veri yok; veri tutan projede ekle | `RISKS.md` | |

## Adım 2: Katman tablosu

Varsayılan düzenden sapmalar:

| Katman | Varsayılan | Seçim |
|---|---|---|
| Repo | Ürün başına tek repo | Aynı |
| CLI çatısı | stdlib `argparse` | Aynı (ADR 0002) |
| Yapılandırma | pydantic-settings | Aynı (ADR 0003) |
| ORM | Düz SQL | Aynı; `sqlite3` + göç dosyaları |
| Cache, kuyruk, gerçek zamanlı, e-posta, ödeme | Yok | Yok |
| Doğrulama | pydantic (Python) | Ortam değişkenlerinde pydantic-settings; CLI girdisinde argparse + çekirdek kuralları |

## Adım 3: Modüller ve temiz mimari

Kullanıcı hikâyeleri (şablon): "Not eklerim", "Notlarımı en yeni başta listelerim". Türetilen projede 15-30 hikâye yazılır, isimler veri modeli, fiiller kullanım durumu olur.

| Modül | Sorumluluk | Sahip olduğu veri | Bağımlı olduğu |
|---|---|---|---|
| `features/notes` | Notları doğrulayıp saklar ve listeler | `notes` tablosu | `shared` |
| `shared` | Ayar yükleme ve hata tabanı | Yok | Yok |
| `cli` | Argüman ayrıştırma ve bağlama | Yok | `features`, `shared` |

Sınır denetimi aracı: import-linter, CI'da ve `make kontrol` içinde `lint-imports`. Sözleşmeler `pyproject.toml` içinde: katmanlar (`cli > features > shared`), yasaklı (`features.*.core` ve `use_cases` sqlite3/http/os/pathlib ve adaptör import etmez), bağımsızlık (`app.features.*`).

## Adım 4: Kalan alanlar

| Alan | Durum | Karar / gerekçe |
|---|---|---|
| Güvenlik ve tehdit modeli | Karar | Ağ yok; SQL yalnız parametreli sorgu (ruff S kuralları); sır `.env`'de, gitleaks commit öncesi ve CI'da |
| Yapay zekâ / LLM | Uygulanamaz | Şablonda LLM yok |
| Kalite hedefleri, SLO | Karar | Test paketi < 60 sn; kapılar `AGENTS.md` içinde |
| Erişilebilirlik ve çok dillilik | Ertelendi (2026-11-18) | Mesajlar Türkçe, sabit; çok dillilik gerekirse ayrı ADR |
| Test stratejisi | Karar | Çekirdek: saf birim testi + sahte store; adaptör ve CLI: gerçek geçici SQLite; kapsama ≥ %80; mutasyon haftalık |
| CI/CD, ortamlar | Karar | GitHub Actions `ci.yml` = `make kontrol` + pip-audit + gitleaks; deploy yok (kütüphane/araç) |
| Tedarik zinciri | Karar | `uv.lock` commit'li, CI'da `--locked`; Dependabot haftalık gruplu; Actions tam SHA; pip-audit |
| Sırlar ve yapılandırma | Karar | `Settings` açılışta doğrulanır; yalnız `.env.example` repoda |
| Gözlem ve işletim | Ertelendi (2026-11-18) | Yalnız `logging` düzeyi ayarı; yapılandırılmış log, canlı hizmet olunca |
| Maliyet ve kota | Uygulanamaz | Ücretli servis yok |
| Pipeline türü | Uygulanamaz (şablonda) | Veri hattı türetilen projede: basamaklar `features/<ad>/use_cases.py` içinde düz fonksiyon |
| Riskler ve sözlük | Karar | `RISKS.md`, `GLOSSARY.md` |

## Adım 5: Kesişen konular (ilk commit'ten önce)

- [x] Tipli config doğrulaması (`shared/config.py`), yalnız `.env.example` repoda
- [x] gitleaks commit öncesi (`.pre-commit-config.yaml`) ve CI'da
- [x] Göç aracı: numaralı SQL + açılışta uygulayıcı (ADR 0004)
- [x] Tutarlı hata biçimi: `AppError` tabanı, `cli.main` tek yerde yakalar (RFC 9457 yalnız HTTP için)
- [ ] JSON log: ertelendi (CLI; Adım 4)
- [x] Kod kalitesi kapıları: tek `make kontrol`, kanca, CI, eşikler ilk günden açık (ADR 0005, 0006)
- [ ] Otomatik deploy: uygulanamaz (şablon)
- [x] LICENSE, AGENTS.md, `docs/adr/`
- [ ] Yedek ve geri yükleme: veri tutan projede (`RISKS.md`)

## Adım 6: Kalite senaryoları

| Kalite | Uyarı | Yanıt | Ölçü |
|---|---|---|---|
| Değiştirilebilirlik | Core'a `sqlite3` import edilir | `lint-imports` kırılır | CI kırmızı |
| Okunabilirlik | Karmaşıklığı 10'u aşan fonksiyon | `ruff check` (C901) kırılır | CI kırmızı |
| Test edilebilirlik | Yeni kural eklenir | Sahte store ile DB'siz test | Core kapsaması ≥ %80, mutasyon ≥ %60 |

## Ölçeğe göre seviye

Seviye 1. Bir üst seviyeye ancak profildeki bir satır değişince geçilir.

## Riskler ve açık sorular

Bkz. `RISKS.md`. Açık soru yok.

## İlk PR'lar (türetilen proje için)

1. P0: bu şablondan repo aç, Adım 0'ı doldur, `notes` örneğini kendi özelliğinle değiştir.
2. İlk gerçek özellik: kabul testi önce, sonra `core.py`, `use_cases.py`, `adapters.py`.
