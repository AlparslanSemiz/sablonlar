# 0004: SQLite (stdlib) ve numaralı SQL göçleri

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Örnek özellik kalıcı veri tutar. Veri deposu ve göç yöntemi değiştirmesi pahalıdır; göç aracı ilk commit'ten önce şarttır.

## Karar

Standart kütüphane `sqlite3`, tek dosya; şema `features/<ad>/migrations/NNNN_ad.sql` dosyalarıyla, açılışta sırayla ve bir kez uygulanır (`schema_migrations` tablosu). Zamanlar UTC ISO-8601 metni, kimlik tamsayı.

## Değerlendirilen seçenekler

- **Varsayılan (radar): SQLite.** Sıfır bağımlılık, yerel dosya, tek yazar.
- **Alembic + SQLAlchemy:** güçlü göç ve ORM; ama ağır bağımlılık, bu ölçekte YAGNI.
- **Postgres:** çok yazar/RLS gerekmedikçe gereksiz.
- **Göçsüz `CREATE TABLE IF NOT EXISTS`:** şema evrimini yönetemez; reddedildi.

## Sonuçlar

- \+ Bağımlılık yok, göç sırası ve geçmişi görünür, her dosya kendi işleminde.
- − Down göçü ve otomatik şema farkı yok; karmaşık göçlerde Alembic'e geçmek gerekir.

## Çıkış planı (1Y)

Adaptör arkasında port olduğu için depo değişimi `adapters.py` ve göç klasörüne sınırlı; Postgres'e geçiş birkaç gün sürer (veri dışa aktarımı dahil).
