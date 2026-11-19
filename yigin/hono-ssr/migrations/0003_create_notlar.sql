-- Örnek özellik: kullanıcının kendi notları (src/features/notlar).
CREATE TABLE notlar (
  id TEXT PRIMARY KEY,
  sahip_id TEXT NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  metin TEXT NOT NULL,
  olusturma TEXT NOT NULL
);
CREATE INDEX notlar_sahip_olusturma ON notlar (sahip_id, olusturma DESC);
