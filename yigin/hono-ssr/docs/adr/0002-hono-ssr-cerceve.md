# 0002: Çerçeve: Hono + hono/jsx ile sunucuda üretilen HTML

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Yığın giriş, oturum, form ve D1 isteyen dinamik web uygulamaları içindir; hedef Cloudflare Workers ücretsiz
katmanıdır (istek başına 10 ms CPU, günde 100 bin istek). Kapılar diğer TS yığınlarıyla aynıdır: tek
`npm run kontrol`, `@cloudflare/vitest-plugin` ile gerçek workerd + yerel D1 kenar testleri, Playwright e2e.
Araştırma ve kaynaklar: şablon deposunda `docs/ilham/fullstack-web.md`.

## Karar

Hono (`hono/jsx`) ile her sayfa sunucuda üretilir; formlar düz HTML `POST` + 303 yönlendirmedir (PRG), bu
yüzden JavaScript kapalıyken de çalışır (e2e'de `chromium-jssiz` projesi kanıtlar). İstemci betiği yoktur;
CSP `default-src 'none'`. Uygulama tek Worker'dır (`src/index.tsx` tek bağlama noktası), statik dosyalar
`public/` altından Workers Static Assets ile sunulur. Derleme adımı ve sanal modül yoktur: vitest eklentisi
uygulamayı doğrudan import eder, `app.request` ile gerçek D1'e karşı sınar.

## Değerlendirilen seçenekler

- **React Router v8 (framework modu) + `@cloudflare/vite-plugin`:** Cloudflare'in önerdiği yol, React ve
  ilerleyici iyileştirmeli `<Form>`. Ancak derleme ve sanal sunucu modülü vitest eklentisiyle sorunlu
  (workers-sdk #10170, "virtual modules" bilinen sorunu); React SSR CPU'su ve paket boyutu ücretsiz katmanda
  daha pahalı. Etkileşimli istemci gerekirse ayrı yığın olarak eklenir.
- **Astro SSR + `@astrojs/cloudflare` v14:** form + actions JS'siz çalışır, ama Astro 7 / Vite 8 / adaptör
  hızlı değişen bir yüzey; şablon ailesinde Astro zaten statik site için var.
- **TanStack Start:** React tabanlı, formları JS'e daha bağımlı, bağımlılık sayısı yüksek.
- **Hono + hono/jsx:** seçildi. `hono-workers` ile aynı çekirdek; en az bağımlılık (hono, zod), test edilebilirlik
  en yüksek, paket küçük.

## Sonuçlar

- \+ JS'siz çalışan formlar, sıkı CSP, küçük paket (`npm run boyut`), hızlı ve gerçekçi kenar testleri.
- − İstemci etkileşimi (anlık doğrulama, sürükle-bırak) için hazır bileşen modeli yok; gerekirse küçük,
  CSP uyumlu (`script-src 'self'`) betik dosyası ya da `hono/jsx/dom` adası eklenir (ADR ister).

## Çıkış planı

Çekirdek (`core.ts`, `use-cases.ts`) çerçeve bilmez; başka çerçeveye geçişte yalnız `routes.tsx`,
`sayfalar.tsx` ve `src/platform/` yeniden yazılır.
