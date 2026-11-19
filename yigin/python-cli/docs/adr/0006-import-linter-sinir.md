# 0006: Sınır denetimi için import-linter

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Temiz mimari kuralları (core G/Ç bilmez, katman yönü, özellik bağımsızlığı) denetlenmezse çürür (kural 11).

## Karar

`import-linter` (2.17; `pyproject.toml`'da `==` ile, `uv.lock`'ta sabit) ile üç sözleşme: `layers` (cli > features > shared), `forbidden` (core ve use_cases G/Ç kütüphanesi ve adaptör import etmez), `independence` (`<paket>.features.*`). `uv run python -m scripts.gorev sinir` `scripts/sinir.py` ile `lint-imports` çalıştırır: çıkış kodu sıfırdan farklıysa, `Analyzed N files` satırında N = 0 ise ya da satır ayrıştırılamazsa kapı kırılır (sessiz yeşil yok). Gerçek çıktı örneği `tests/unit/fikstur/lint_imports_cikti.txt` içinde birim testin fikstürüdür; sürüm değişince çıktı biçimi kayarsa kapı bilerek kırılır.

## Değerlendirilen seçenekler

- **Varsayılan (temiz-mimari.md): import-linter.**
- **pytest-archon / tach:** benzer; tach yeni ve daha ağır yapılandırma.
- **Elle grep betiği:** bakım yükü, dolaylı import'u kaçırır.

## Sonuçlar

- \+ Dolaylı import zincirlerini de yakalar; joker ile yeni özellikler otomatik kapsanır.
- − Yasak listesi (stdlib G/Ç modülleri) elle güncel tutulur.
- − Çıktı metnine bağlıdır; import-linter yükseltmesinde fikstür yenilenir.

## Çıkış planı

Sözleşmeler `pyproject.toml` içinde bildirimsel; araç değişimi bir gün.
