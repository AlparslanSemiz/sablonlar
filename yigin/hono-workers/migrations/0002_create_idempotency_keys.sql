-- Göç dosyaları yalnız ileri eklenir; var olan dosya değiştirilmez.
-- POST'larda Idempotency-Key kayıtları. Anahtar yol (scope) ile kapsamlanır; kayıt expires_at'e
-- kadar canlıdır, dolanlar okunurken yok sayılır, aynı anahtarla yeni yazımda silinir.
CREATE TABLE idempotency_keys (
  scope           TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  fingerprint     TEXT NOT NULL,
  link_id         TEXT NOT NULL REFERENCES links (id),
  created_at      TEXT NOT NULL,
  expires_at      TEXT NOT NULL,
  PRIMARY KEY (scope, idempotency_key)
) STRICT;

CREATE INDEX idempotency_keys_expires_at_idx ON idempotency_keys (expires_at);
