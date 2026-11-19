# 0012: Mimari kuralların araçla denetimi ve bağımlılık kapısı

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Temiz mimari kuralları (özellik bağımsızlığı, adaptörlerin yalnız bağlama noktasından bağlanması, kardeş modüllerde döngü olmaması, iç modüllerin kapsülü) elle denetlendiğinde çürür. ADR 0006 üç sözleşme (`layers`, `forbidden`, `independence`) kurdu; adaptör import'unu yalnız `cli`'ya bağlama (kural 8), döngüsüzlük ve `_` ile başlayan modüllerin kapsülü hâlâ denetimsizdi. Kapı kırıldığında ajan nedenini aracın çıktısında bulabilmeli. Bağımlılık hijyeni (bildirilmemiş, kullanılmayan, geçişli bağımlılık) için de araçla bir kapı gerekir.

## Karar

`import-linter` 2.17 ile üç sözleşme eklenir:

- `acyclic_siblings` (`<paket>.shared` ve `<paket>.features.*` altındaki kardeş modüller döngüsüz),
- `protected` (`<paket>.features.*.adapters` yalnız `<paket>.cli` tarafından import edilir),
- `private_modules` (`_` ile başlayan modül yalnız ana paketinden import edilir).

Her sözleşmede (eskiler dahil) boş olmayan Türkçe `broken_contract_guidance` vardır: sözleşme kırılınca düzeltme yönü `uv run python -m scripts.gorev sinir` çıktısında yazar. `scripts/check_gates.py` (`kapi_python.importlinter_denetle`) her sözleşmede guidance'ın varlığını ve üç türün sözleşme listesinde durduğunu zorunlu tutar; silinirse `uv run python -m scripts.gorev kapi` KAPI UYUMU KIRMIZI verir. `ignore_imports` kullanılamaz.

`deptry` dev grubuna girer ve `uv run python -m scripts.gorev bagimlilik` olarak `uv run python -m scripts.gorev kontrol`'e katılır. `[tool.deptry]` yalnız ilk-taraf modül adlarını (`scripts/` içindeki kardeş betikler) bildirir; tek gerekçeli istisna `DEP003 = ["pydantic"]`: `pydantic` zorunlu olarak `pydantic-settings` ile gelir, ayrı bağımlılık satırı profilleri ve kilidi değiştirirdi. Kapıyı gevşetmek yerine bildirimi düzeltmek kuraldır.

## Değerlendirilen seçenekler

- **import-linter'ın yeni sözleşme türleri (seçilen):** sürüm zaten sabit, çıktı rehberi taşır, ek araç yok.
- **tach ya da pytest-archon:** benzer işi yapar ama ikinci bir yapılandırma dili ve kilit yükü getirir; ADR 0006'daki karar korunur.
- **Elle grep betiği:** dolaylı import'u ve döngüyü kaçırır, bakım yükü olur.
- **Bağımlılık için `pip-check` ya da yalnız `pip-audit`:** `pip-audit` zafiyet bakar, bildirilmemiş import'u görmez; `deptry` kaynağı AST ile tarar.

## Sonuçlar

- \+ Adaptör, döngü ve kapsül ihlalleri `uv run python -m scripts.gorev sinir`'de düzeltme yönüyle kırmızı olur.
- \+ Guidance silinmesi kapı uyumunda yakalanır; kuralın sessizce zayıflaması zorlaşır.
- \+ Bildirilmemiş ve geçişli bağımlılık commit öncesi yakalanır.
- − `protected` yalnız `cli`'ya izin verir; ikinci bir bağlama noktası gerekirse sözleşme bilinçli genişletilir (ADR ile).
- − `deptry` için `known_first_party` listesi yeni betik modülü eklenince elle güncellenir.

## Çıkış planı

Sözleşmeler ve `[tool.deptry]` `pyproject.toml` içinde bildirimseldir; araç değişirse `kapi_python.importlinter_denetle` ve `uv run python -m scripts.gorev sinir`/`uv run python -m scripts.gorev bagimlilik` hedefleri tek yerde güncellenir.
