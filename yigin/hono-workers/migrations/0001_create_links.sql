-- Göç dosyaları yalnız ileri eklenir; var olan dosya değiştirilmez.
CREATE TABLE links (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  url        TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX links_created_at_idx ON links (created_at DESC);
