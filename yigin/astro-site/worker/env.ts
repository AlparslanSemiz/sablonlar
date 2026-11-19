// Worker ortamı: bağlamalar (wrangler.jsonc) ve secret'lar. Sır DEĞERLERİ burada ve depoda yoktur;
// yalnız adları vardır: canlıda `wrangler secret put <AD>`, yerelde `.dev.vars` (bkz. .dev.vars.example).
export interface Env {
  ASSETS: Fetcher;
  ENVIRONMENT?: string;
  /** Yayın alan adı (wrangler vars; gönderen adresinin alan kısmı). */
  ALAN_ADI: string;
  /** Ana dil (wrangler vars; form dönüş adresi için). */
  ANA_DIL: string;
  /** Cloudflare Email Routing `send_email` bağlaması (doğrulanmış alıcıya gönderir). */
  CONTACT_EMAIL: SendEmail;
  /** Workers Rate Limiting bağlaması (isolate'lar arası best-effort; ADR 0004). */
  HIZ_SINIRI: RateLimit;
  /** waitlist modülü: D1 veritabanı (AB jurisdiction; wrangler.jsonc). Modül yoksa bağlama da yoktur. */
  DB?: D1Database | undefined;
  /** SECRET: iletişim mesajlarının gideceği doğrulanmış adres (Email Routing'de doğrulanmış olmalı). */
  CONTACT_TO?: string;
  /** SECRET: Turnstile gizli anahtarı (site anahtarı herkese açıktır, derleme değişkenidir). */
  TURNSTILE_SECRET_KEY?: string;
}

// `cloudflare:workers` içindeki `env` ve `exports` bu türleri kullansın (testlerde ve kodda).
type WorkerEnv = Env;
declare global {
  namespace Cloudflare {
    interface Env extends WorkerEnv {}
  }
}
