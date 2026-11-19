# 0009: İsteğe bağlı JSON log ve etiketle sürüm

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

CLI çıktısı stdout'tadır; tanılama logu stderr'e gider. Otomasyon ve veri hatlarında satır başına JSON okunabilir olmalı, ama log kişisel veri sızdırmamalı. Ayrıca yayımlanan her sürüm doğrulanabilir (sağlama toplamlı) olmalı.

## Karar

- `shared/log.py`: `APP_LOG_FORMAT=text|json` ve `--log-format` bayrağı (bayrak ortam değişkenini ezer). JSON satırı yalnız `time`, `level`, `logger`, `message` ve varsa `exception` (yalnız tür adı) taşır; `extra` alanları, istisna mesajı ve izleme (traceback) yazılmaz. Varsayılan düz metindir.
- `surum.yml` (yalnız `deploy=evet` ve `seviye=urun`): `v*` etiketi `uv run python -m scripts.gorev kontrol`, `uv build`, `SHA256SUMS` ve GitHub release üretir. Etiket `pyproject.toml` sürümüyle eşleşmezse durur. `contents: write` yalnız bu işte verilir; üçüncü taraf eylem yoktur (`gh` runner'da hazırdır).

## Değerlendirilen seçenekler

- **structlog / python-json-logger:** daha zengin; ama ek bağımlılık ve `Any` sızıntısı, ihtiyaç kanıtlanmadı.
- **Her zaman JSON:** terminalde okunaksız; reddedildi.
- **PyPI yayını:** gizli anahtar ve hesap gerektirir; şablonda yok. İhtiyaç olursa trusted publishing ile ayrı ADR.

## Sonuçlar

- \+ Sıfır bağımlılık, testli, kişisel veri yazılmaz; her sürümde doğrulanabilir sağlama toplamı.
- − Zengin bağlam alanları (örn. istek kimliği) yoktur; gerekirse güvenli alan listesiyle genişletilir.

## Çıkış planı

Log tek dosyada (`shared/log.py`); başka biçimlendiriciye geçiş `configure_logging` içindir. Sürüm iş akışı tek dosyadır.
