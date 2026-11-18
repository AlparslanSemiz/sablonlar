# Riskler ve bilinçli kestirmeler

| Tarih | Risk / kestirme | Önlem | Gözden geçirme |
|---|---|---|---|
| 2026-11-18 | Dosya uzunluğu kapısı ruff'ta yok; `tests/test_kalite.py` ile denetleniyor | Test kırılırsa modülü böl | Ruff'a kural gelirse taşı |
| 2026-11-18 | Bilişsel karmaşıklık için ayrı araç yok; C901 ≤ 10 vekil olarak kullanılıyor | Eşik eşdeğerinden sıkı | Yeni araç çıkarsa ADR |
| 2026-11-18 | Göç SQL'i `executescript` ile uygulanıyor; `noqa: S608` tek satır (ad regex ile doğrulanıyor) | Dosya adı `^\d{4}_[a-z0-9_]+\.sql$` | Göç sayısı artarsa Alembic'i ADR ile değerlendir |
| 2026-11-18 | Geri alma (down) göçü yok; yalnız ileri | Genişlet-daralt yöntemi | İlk canlı veride |
| 2026-11-18 | mutmut `source_paths` elle güncelleniyor | Yeni özellikte README adımı | Özellik sayısı artınca |
| 2026-11-18 | Commit kancası `gitleaks` binary'sini sistemde bekliyor | CI'da gitleaks-action ayrıca çalışır | `make kurulum` notu |
| 2026-11-18 | Şablon içinde yedek/geri yükleme yok (SQLite dosyası) | Gerçek veri tutan projede ekle | İlk gerçek veriden önce |

Açık sorular: yok.
