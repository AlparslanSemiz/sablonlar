# 0008: Commit öncesi kanca olarak lefthook

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Hızlı kapı (biçim + lint + gitleaks) commit öncesinde çalışmalı; tam kapı CI'da. Üç yığın (Python ve iki TS) aynı kanca aracını kullanmalı; yapılandırma tek kaynaktan gelmeli.

## Karar

`lefthook` kullanılır. `lefthook.yml` şablonun `ortak/` klasöründen üretilir (elle düzenlenmez): `uv run ruff format --check` + `uv run ruff check` (yalnız staged `.py`) ve `gitleaks git --pre-commit --staged`. `uv run python -m scripts.gorev kurulum` `lefthook install` çalıştırır; `lefthook` ve `gitleaks` sistemde kurulu olmalıdır. Python bağımlılıklarında `pre-commit` yoktur.

## Değerlendirilen seçenekler

- **Varsayılan (kod-kalitesi.md): lefthook.** Tek Go binary'si, hızlı, dilden bağımsız; üç yığında aynı yapılandırma.
- **pre-commit:** Python'a özgü (ADR'nin önceki sürümünün seçimi); TS yığınlarıyla ortak olamaz ve ayrı bağımlılık getirir.
- **Elle `.git/hooks`:** paylaşılamaz.

## Sonuçlar

- \+ Tek araç, üç yığında aynı kanca; gitleaks CLI'ı (`gitleaks git`) kancada ve CI'da aynı.
- − Geliştiricinin `lefthook` ve `gitleaks` kurması gerekir (`uv run python -m scripts.gorev kurulum` eksikse hata verir).

## Çıkış planı

`lefthook.yml` yerine `.pre-commit-config.yaml` yazmak 15 dakikadır; şablonda `ortak/lefthook.yml.jinja` değişir.
