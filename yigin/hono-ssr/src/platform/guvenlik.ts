import type { MiddlewareHandler } from "hono";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./app-env";

// Sunucuda üretilen HTML: satır içi betik yok, yalnız kendi kökenimizden stil ve görsel;
// formlar yalnız kendi kökenimize gönderilir, sayfa başka siteye gömülemez.
const basliklar = secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'none'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'"],
    formAction: ["'self'"],
    baseUri: ["'none'"],
    frameAncestors: ["'none'"],
  },
  referrerPolicy: "same-origin",
});

// Oturumlu sayfalar paylaşılan önbelleğe girmez (başka kullanıcıya sızmasın).
const onbellekYok: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-store");
};

// CSRF: form gönderimlerinde Origin başlığı isteğin kendi kökeniyle aynı olmalı (hono/csrf).
// Çerez ayrıca SameSite=Lax'tır (src/features/hesap/routes.tsx); iki katman birlikte.
const kokenDenetimi = csrf();

// Sıralı ara katmanlar; requestContext'ten sonra bağlanır: app.use("*", ...guvenlik).
export const guvenlik: MiddlewareHandler<AppEnv>[] = [basliklar, onbellekYok, kokenDenetimi];
