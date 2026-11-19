# Riskler ve bilinçli kestirmeler

| Tarih | Risk / kestirme | Önlem | Gözden geçirme |
|---|---|---|---|
| 2026-11-18 | Göç SQL'i `executescript` ile uygulanıyor; `noqa: S608` tek satır (ad regex ile doğrulanıyor) | Dosya adı `^\d{4}_[a-z0-9_]+\.sql$` | Göç sayısı artarsa Alembic'i ADR ile değerlendir |
| 2026-11-18 | Geri alma (down) göçü yok; yalnız ileri | Genişlet-daralt yöntemi | İlk canlı veride |
| 2026-11-18 | mutmut `source_paths` elle güncelleniyor | Yeni özellikte README adımı | Özellik sayısı artınca |
| 2026-11-18 | Commit kancası `lefthook` ve `gitleaks` binary'lerini sistemde bekliyor | CI'da ortak `sir` iş akışı `gitleaks git` ile ayrıca çalışır | `uv run python -m scripts.gorev kurulum` notu |
| 2026-11-18 | Sınır kapısı import-linter çıktısındaki `Analyzed N files` satırını ayrıştırıyor | Sürüm `uv.lock` ile sabit; biçim kayarsa kapı bilerek kırılır, fikstür testi yakalar | import-linter yükseltmesinde fikstürü yenile |
| 2026-11-18 | mutmut yalnız `features/notes` çekirdeğini ve kullanım durumlarını mutasyona uğratır; test seçimi elle listelenir | Yeni özellikte `source_paths` ve `pytest_add_cli_args_test_selection` güncellenir (README) | Özellik sayısı artınca |
| 2026-11-18 | JSON log kişisel veri taşıyabilecek alanları (extra, istisna mesajı) bilerek yazmaz; hata ayıklama bilgisi azalır | Gerekirse güvenli alan listesiyle genişlet (ADR 0009) | İlk canlı kullanımda |
| 2026-11-18 | Şablon içinde yedek/geri yükleme yok (SQLite dosyası) | Gerçek veri tutan projede ekle | İlk gerçek veriden önce |
| 2026-11-19 | ruff PLR0917 ve PLR1702 preview kuralları; `ruff>=0.17.5` alt sınırı, sürüm `uv.lock` ile sabit | Dependabot PR'ında kural kırılırsa kod düzeltilir, eşik gevşetilmez | ruff yükseltmesinde |
| 2026-11-19 | jscpd deterministik modda yalnız ≥ 6 satır ve ≥ 60 token'lık, aynı simgeli kopyaları sezer; yeniden adlandırılmış (anlamsal) ya da daha kısa kopya denetlenmez | Gözden geçirmede aranır; `--semantic` belirsiz olduğu için kullanılmaz | jscpd yükseltmesinde |
| 2026-11-19 | Eşikler ürüne üretilmiş kopya olarak yazılır (`pyproject.toml`, `.jscpd.json`, `scripts/gorev.py`); ürün sahibi elle gevşetebilir | Kaynak kökteki `ortak/esikler.toml`; `copier update` farkı gösterir. `check_gates` yerel `.kapi-esikler.toml`'u `scripts/kanonik-esikler.toml` ile karşılaştırır (gevşek değer kırmızı); iki dosya ve betik birlikte değişirse geçer | `copier update` farkında |
| 2026-11-19 | Profil riski (yalnız `llm` seçiliyse): günlük sayaç `data/llm_sayac.json` tek süreç içindir; eşzamanlı çalıştırmada yarış bütçeyi biraz aşabilir | Sağlayıcı panelinde ikinci tavan; çok süreçli kullanımda sayacı SQLite'a taşı (ADR 0010) | İlk çok süreçli kullanımda |
| 2026-11-19 | Profil riski (yalnız `llm`): token tahmini kaba (karakter / 4); eval sahte sağlayıcıyla koşar, model kalitesi regresyonunu yakalamaz | Gerçek harcama yanıttaki sayılarla işlenir; kalite kendi setinle elle ölçülür | Sağlayıcı ya da model değişince |
| 2026-11-19 | Profil riski (yalnız `llm`): istem metni dışarıdan gelen veriyi içerir, istem enjeksiyonu mümkündür; çıktı yalnız şemayla doğrulanır, eylem tetiklemez | Çıktıyı başka bir komuta ya da kabuğa verme; istem dosyası veriyi yönerge saymamayı söyler | Çıktıyla eylem yapılacaksa |
| 2026-11-19 | Profil riski (yalnız `belge`): `pdftotext` ve `typst` sistemde ayrıca kurulu olmalı; testler sahte komutla koşar, gerçek araç çıktısı CI'da denenmez | `AracError` açık mesaj verir; gerçek araç denemesi elle | İlk gerçek belgeyle |
| 2026-11-19 | Profil riski (yalnız `belge`): `belge turet` her seferinde tüm kayıtları baştan yükler; `S603` yalnız belge `adapters.py` için dosya bazında kapalı (kabuk yok, argv liste) | Binlerce kayıtta artımlı kurulum ekle; istisna ADR 0011'de gerekçeli | Kayıt sayısı artınca |

Açık sorular: yok.
