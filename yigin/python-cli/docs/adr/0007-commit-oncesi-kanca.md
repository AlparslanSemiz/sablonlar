# 0007: Commit öncesi kanca olarak pre-commit

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Hızlı kapı (biçim + lint + gitleaks) commit öncesinde çalışmalı; tam kapı CI'da.

## Karar

`pre-commit` (4.7.0, dev bağımlılığı) ile yalnız `repo: local` kancalar: `uv run ruff format`, `uv run ruff check --fix`, `gitleaks git --pre-commit --staged`.

## Değerlendirilen seçenekler

- **Varsayılan (kod-kalitesi.md): lefthook.** Tek Go binary'si, hızlı; ayrı kurulum ister ve bu şablonda doğrulanamadı.
- **pre-commit:** uv ile kurulur (`uv sync`), tek komutla (`make kurulum`) açılır, şablonda çalıştırılıp doğrulandı.
- **Elle `.git/hooks`:** paylaşılamaz.

## Sonuçlar

- \+ Ek sistem kurulumu yok (gitleaks hariç), kolay doğrulanır.
- − Python ekosistemine bağlı; Python dışı projelerde lefthook tercih edilir.

## Çıkış planı

`.pre-commit-config.yaml` yerine `lefthook.yml` yazmak 15 dakikadır.
