import type { Child } from "hono/jsx";

// Tek sayfa düzeni: sunucuda üretilen HTML, satır içi betik ve stil yok (CSP: guvenlik.ts).
// `kullanici` verilirse üst çubukta e-posta ve çıkış formu görünür.
export type DuzenOzellikleri = {
  baslik: string;
  kullanici?: string | undefined;
  children?: Child;
};

export function Duzen({ baslik, kullanici, children }: DuzenOzellikleri) {
  return (
    <html lang="tr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{baslik}</title>
        <link rel="stylesheet" href="/stil.css" />
      </head>
      <body>
        <header>
          <nav aria-label="Ana menü">
            <a href="/">Ana sayfa</a>
            {kullanici ? (
              <form method="post" action="/cikis" class="satir-ici">
                <span>{kullanici}</span> <button type="submit">Çıkış</button>
              </form>
            ) : (
              <span>
                <a href="/giris">Giriş</a> <a href="/kayit">Kayıt</a>
              </span>
            )}
          </nav>
        </header>
        <main>
          <h1>{baslik}</h1>
          {children}
        </main>
      </body>
    </html>
  );
}

// Form alanı hatalarını kullanıcıya gösteren liste (role=alert: ekran okuyucu duyurur).
export function Hatalar({ hatalar }: { hatalar: readonly string[] }) {
  if (hatalar.length === 0) return null;
  return (
    <ul role="alert" class="hatalar">
      {hatalar.map((h) => (
        <li>{h}</li>
      ))}
    </ul>
  );
}
