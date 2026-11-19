# 0007: Kalite kapıları ve eşikler

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Refactor istemeyen kod için eşikler ilk günden açık olmalı (`kod-kalitesi.md`). Şablon bunları tek `uv run python -m scripts.gorev kontrol` komutuna bağlar.

## Karar

ruff 0.17.5 (biçim + lint: PLR0913/PLR0917 ≤ 4 parametre, PLR0915 ≤ 50 ifade, PLR1702 ≤ 3 iç içe blok, ANN, S, DTZ, PGH; preview kuralları `explicit-preview-rules` ile yalnız adı geçenler), complexipy 9.0.0 (bilişsel karmaşıklık ≤ 15, `uv run python -m scripts.gorev karmasiklik`), jscpd 5.4.3 (kopya kod, deterministik mod, `uv run python -m scripts.gorev kopya`), pyright 1.1.414 strict (`# type: ignore` kapalı), vulture 2.16 (ölü kod), pytest 9.2 + pytest-cov (urun seviyesinde ≥ %80), mutmut 3.8.1 (haftalık; urun seviyesinde `scripts/mutasyon_esik.py` ile puan < %60 ise kırar), pip-audit 2.10.1. Fonksiyon (≤ 50 satır, `def` satırından son satıra) ve dosya (≤ 300) uzunluğu `scripts/uzunluk.py` ile (stdlib `ast`; testler hariç, 0 dosya = kırmızı) denetlenir. Make adları üç yığında aynıdır: `kontrol lint lint:duzelt tip sinir olu-kod uzunluk test mutasyon`; Python'da ayrıca `karmasiklik` ve `kopya` vardır. Eşikler şablonda tek yerde (`ortak/esikler.toml`; copier değişkenleri `esik_*`) durur. Hangi kapının hangi seviyede açık olduğu ADR 0001'dedir.

## Değerlendirilen seçenekler

- **Varsayılan (kod-kalitesi.md): ruff + pyright + vulture + pytest.**
- **mypy:** daha yavaş; pyright strict daha sıkı varsayılanlara sahip.
- **pylint / flake8 + eklentileri:** ruff hepsini tek araçta karşılıyor.
- **Bilişsel karmaşıklık için ruff'ın döngüsel karmaşıklık vekili:** ölçtüğü şey farklı; yerine bilişsel karmaşıklığı doğrudan ölçen complexipy seçildi (ruff'ta bu kural yok).
- **Dosya/fonksiyon uzunluğu için pytest testi:** kapı ürün kodundan ayrı bir test olarak yaşıyordu; fonksiyon sınırını da kapsayan, ortak `ast` betiği (`scripts/uzunluk.py`) seçildi.
- **Kopya kod için anlamsal mod (`--semantic`):** belirsiz ve sürüme duyarlı; deterministik mod seçildi, anlamsal kopya boşluğu `RISKS.md`'de.

## Sonuçlar

- \+ Tek komut, hızlı (saniyeler), CI ile aynı.
- − Ruff preview kuralları (PLR0917, PLR1702) sürümler arası değişebilir; Dependabot PR'ında kırılırsa kural düzeltilir, gevşetilmez.

## Çıkış planı

Her araç bağımsız bir görev satırıdır (scripts/gorev.py); biri bırakılırsa yerine yenisi konur, eşik korunur.
