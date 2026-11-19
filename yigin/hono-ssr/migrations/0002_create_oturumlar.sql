-- Oturumlar. id = SHA-256(belirteç) onaltılık; belirtecin kendisi yalnız çerezde durur, sızan
-- veritabanı oturum çaldırmaz. son_kullanma: Unix ms.
CREATE TABLE oturumlar (
  id TEXT PRIMARY KEY,
  kullanici_id TEXT NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  son_kullanma INTEGER NOT NULL
);
CREATE INDEX oturumlar_kullanici ON oturumlar (kullanici_id);
