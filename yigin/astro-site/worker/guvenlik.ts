// Güvenlik başlıkları ve CSP: Worker'dan geçen HER yanıta (statik varlıklar dahil) uygulanır.
// Çerez yoktur: yanıttaki Set-Cookie bile atılır. Turnstile ve (isteğe bağlı) Cloudflare Web Analytics
// alanları izinlidir; satır içi script/stil izni yoktur (astro.config: inlineStylesheets "never").

const TURNSTILE = "https://challenges.cloudflare.com";
const ANALITIK_BETIK = "https://static.cloudflareinsights.com";
const ANALITIK_UC = "https://cloudflareinsights.com";

export const CSP = [
  "default-src 'none'",
  `script-src 'self' ${TURNSTILE} ${ANALITIK_BETIK}`,
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "manifest-src 'self'",
  `connect-src 'self' ${TURNSTILE} ${ANALITIK_UC}`,
  `frame-src ${TURNSTILE}`,
  "form-action 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const BASLIKLAR: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

/** Yanıtın kopyasına güvenlik başlıklarını yazar; `Set-Cookie` atılır. */
export function guvenlikBasliklari(yanit: Response): Response {
  const sonuc = new Response(yanit.body, yanit);
  sonuc.headers.delete("set-cookie");
  for (const [ad, deger] of Object.entries(BASLIKLAR)) sonuc.headers.set(ad, deger);
  return sonuc;
}
