# AGENTS.md

Python 3.12 CLI/araç/veri hattı şablonu. Ajan ve insan aynı çıtayı görür.

## Komutlar

- `uv sync`: kurulum
- `make kontrol`: tek kapı. Sırayla `ruff format --check`, `ruff check`, `pyright`, `lint-imports`, `vulture`, `pytest` (+ core kapsaması). Her değişiklikten sonra çalıştır; kırmızıysa merge yok.
- `make bicimle`: biçim ve otomatik düzeltme
- `make denetim`: pip-audit; `make gizli`: gitleaks; `make mutasyon`: mutmut (haftalık)

## 11 kural (hepsi CI'da ya da testte denetlenir)

1. Çekirdek (`core.py`) dışarıyı bilmez: sqlite3, http, os, dosya import etmez.
2. Bağımlılık içe akar: `cli > features > shared`; adaptör çekirdeği import eder, tersi olmaz.
3. Port'u kullanan tanımlar (`NoteStore` `core.py` içinde); adaptör uygular.
4. G/Ç yalnız `adapters.py` içinde (SQL, dosya, ağ).
5. Girdi kenarda doğrulanır (pydantic-settings, argparse); değişmezleri çekirdek korur.
6. Sınırdan düz veri geçer (frozen dataclass), satır nesnesi geçmez.
7. İşlem başına bir kullanım durumu: `use_cases.py` içinde düz fonksiyon.
8. Bağlama tek yerde: `cli.py`.
9. Özellikler birbirini import etmez; ortak kod `shared/` altına.
10. İş mantığı DB'siz test edilir (sahte store); adaptör gerçek geçici SQLite ile.
11. Sınır kuralları CI'da derlemeyi kırar; kural gevşetilmez.

## Eşikler (pyproject.toml içinde açık)

Dosya ≤ 300 satır (`tests/test_kalite.py`), fonksiyon ≤ 50 satır (PLR0915), karmaşıklık C901 ≤ 10, parametre ≤ 4 (PLR0913/PLR0917), iç içe blok ≤ 3 (PLR1702), `Any`/`# type: ignore` yok (ANN401, PGH003, pyright `enableTypeIgnoreComments=false`), döngüsel bağımlılık yok (import-linter), core kapsaması ≥ %80, core mutasyon puanı ≥ %60 (haftalık), testler < 60 sn.

## Kapıyı asla gevşetme

Kapı kırılınca kod düzeltilir; eşik, `noqa`, `ignore` ya da sözleşme gevşetilmez. Eşik gerçekten yanlışsa ADR yaz. İstisna gerekiyorsa tek satır `noqa` + gerekçe yorumu.

## Çalışma kuralları

- Önce test, sonra kod. Hata düzeltmesi önce hatayı yakalayan testle başlar.
- Üç kuralı: mantık üçüncü kez yazılınca `shared/` altına çıkar.
- Port yalnız testte sahte gerekiyorsa ya da gerçekten değişecekse eklenir.
- SQL değişikliği: yeni numaralı dosya `features/<ad>/migrations/NNNN_ad.sql`; eskisine dokunulmaz.
- Alan terimleri `GLOSSARY.md` içinde; bilinçli kestirmeler `RISKS.md` içinde.
- Sır, token, e-posta repoya girmez; yalnız `.env.example`.
- Actions'lar tam commit SHA ile sabitlenir.
