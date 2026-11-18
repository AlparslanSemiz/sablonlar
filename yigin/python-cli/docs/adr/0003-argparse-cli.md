# 0003: CLI için stdlib argparse

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Bir komut satırı çatısı gerekiyor. Şablonda bağımlılık sayısı en azda tutulur.

## Karar

`argparse` (stdlib) kullanılır; üçüncü taraf CLI çatısı eklenmez.

## Değerlendirilen seçenekler

- **Varsayılan: argparse.** Ek bağımlılık yok, ömür boyu bakımlı, iç içe alt komutlar destekli.
- **Typer / Click:** daha az kod ve renkli yardım; ama bağımlılık ve sıkı tipte `Any` sızıntısı.
- **cyclopts:** modern ve tipli; yenilik jetonu harcar, ihtiyaç kanıtlanmadı.

## Sonuçlar

- \+ Sıfır bağımlılık, kolay test (`main(argv)`).
- − Çok komutlu büyük araçlarda daha fazla tekrar eden kod.

## Çıkış planı

CLI yalnız `cli.py` içinde olduğundan çatı değişimi tek dosyadır (birkaç saat). Çok komut büyürse bu ADR'yi yeniden aç.
