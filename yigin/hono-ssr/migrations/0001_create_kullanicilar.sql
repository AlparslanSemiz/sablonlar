-- Kullanıcılar. E-posta küçük harfe çevrilmiş olarak saklanır (src/features/hesap/core.ts).
-- parola_ozeti: "pbkdf2-sha256$<tekrar>$<tuz>$<özet>" (base64url); düz parola hiçbir yerde tutulmaz.
CREATE TABLE kullanicilar (
  id TEXT PRIMARY KEY,
  eposta TEXT NOT NULL UNIQUE,
  parola_ozeti TEXT NOT NULL,
  olusturma TEXT NOT NULL
);
