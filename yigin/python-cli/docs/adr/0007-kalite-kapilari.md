# 0007: Kalite kapıları ve eşikler

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Refactor istemeyen kod için eşikler ilk günden açık olmalı (`kod-kalitesi.md`). Şablon bunları tek `make kontrol` komutuna bağlar.

## Karar

ruff 0.17.5 (biçim + lint: C901 ≤ 10, PLR0913/PLR0917 ≤ 4 parametre, PLR0915 ≤ 50 ifade, PLR1702 ≤ 3 iç içe blok, ANN, S, DTZ, PGH), pyright 1.1.414 strict (`# type: ignore` kapalı), vulture 2.16 (ölü kod), pytest 9.2 + pytest-cov (urun seviyesinde ≥ %80), mutmut 3.8.1 (haftalık; urun seviyesinde `scripts/mutasyon_esik.py` ile puan < %60 ise kırar), pip-audit 2.10.1. Dosya uzunluğu (≤ 300) pytest testiyle denetlenir. Make adları üç yığında aynıdır: `kontrol lint lint:duzelt tip sinir olu-kod uzunluk test mutasyon`. Eşikler şablonda tek yerde (copier sabitleri) durur. Hangi kapının hangi seviyede açık olduğu ADR 0001'dedir.

## Değerlendirilen seçenekler

- **Varsayılan (kod-kalitesi.md): ruff + pyright + vulture + pytest.**
- **mypy:** daha yavaş; pyright strict daha sıkı varsayılanlara sahip.
- **pylint / flake8 + eklentileri:** ruff hepsini tek araçta karşılıyor.
- **Bilişsel karmaşıklık ≤ 15 için ayrı araç:** ruff'ta yok; C901 ≤ 10 vekil olarak, daha sıkı olduğundan kabul edildi (`RISKS.md`).

## Sonuçlar

- \+ Tek komut, hızlı (saniyeler), CI ile aynı.
- − Ruff preview kuralı (PLR1702) sürümler arası değişebilir; Dependabot PR'ında kırılırsa kural düzeltilir, gevşetilmez.

## Çıkış planı

Her araç bağımsız bir Makefile satırıdır; biri bırakılırsa yerine yenisi konur, eşik korunur.
