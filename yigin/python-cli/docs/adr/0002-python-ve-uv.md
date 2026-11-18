# 0002: Python 3.12 ve uv

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Şablon CLI, araç ve veri hattı projelerinin başlangıcıdır. Dil ve paket yöneticisi değiştirmesi pahalı bir karardır.

## Karar

Python 3.12 ve uv (`pyproject.toml` + `uv.lock`, `src/` düzeni) kullanılır.

## Değerlendirilen seçenekler

- **Varsayılan (radar): Python + uv.** Hızlı kurulum, kilit dosyası, tek araçla Python sürümü yönetimi; uv 0.13.9 (2026-11'de aktif).
- **pip + venv + requirements.txt:** kilit ve sürüm yönetimi elle; artısı: ek araç yok.
- **Poetry:** olgun, ama uv'den yavaş ve ayrı kurulum ister.
- **Python 3.13+:** 3.12 yeterli ve tüm araçlarca destekli; üst sürüm gerekirse `requires-python` yükseltilir.

## Sonuçlar

- \+ Tek komutla tekrarlanabilir kurulum (`uv sync --locked`), CI'da hızlı.
- − Geliştiricinin uv kurması gerekir.

## Çıkış planı (1Y)

`pyproject.toml` standart olduğu için pip/Poetry'ye geçiş birkaç saat sürer; `uv export` ile requirements üretilebilir.
