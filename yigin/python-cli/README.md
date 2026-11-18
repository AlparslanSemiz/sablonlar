# sablon-python-cli

Python CLI, araç ve veri hattı projeleri için GitHub şablon deposu. Yeni projeyi "Use this template" ile aç, sonra `docs/MIMARI.md` içindeki Adım 0 yer tutucularını doldur.

Hazır gelenler: Python 3.12, uv, `src/` düzeni, sınır denetimi (import-linter), sıkı tip (pyright), ruff, vulture, pytest, CI, haftalık mutasyon testi, Dependabot, commit öncesi kanca ve örnek bir özellik (`notes`: SQLite'a not ekle/listele).

## Hızlı başlangıç

```
uv sync
cp .env.example .env
uv run app notes add "ilk not"
uv run app notes list
make kontrol
```

`make kurulum` bağımlılıkları kurar ve commit öncesi kancayı açar (sistemde `gitleaks` olmalı).

## Komutlar

| Komut | Ne yapar |
|---|---|
| `make kontrol` | biçim, lint, tip, sınır, ölü kod, test (CI ile aynı) |
| `make bicimle` | ruff ile biçimle ve düzelt |
| `make denetim` | pip-audit (bağımlılık açıkları) |
| `make gizli` | gitleaks ile geçmiş taraması |
| `make mutasyon` | mutmut (haftalık, PR'ı kırmaz) |

## Düzen

```
src/app/cli.py              giriş ve bağlama noktası
src/app/features/<ad>/      core.py (saf kurallar + port), use_cases.py, adapters.py
src/app/shared/             config, hata tabanı (G/S yok)
```

Yeni özellik: `features/notes` klasörünü kopyala, adı değiştir, `cli.py` içinde bağla, `pyproject.toml` içindeki mutmut `source_paths` satırına ekle. Sınır sözleşmeleri joker (`app.features.*`) kullandığı için ayrıca değişiklik gerekmez.

Kurallar ve eşikler: `AGENTS.md`. Mimari: `docs/MIMARI.md`. Kararlar: `docs/adr/`. Lisans: MIT.
