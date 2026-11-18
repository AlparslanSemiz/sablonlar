import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./app-env";

// Yalnız yapılandırmadaki tek köken izin alır. Yapılandırma boşsa hiçbir köken izin almaz;
// "*" ve köken yansıtma yok. Saf fonksiyon: bkz. guvenlik.test.ts.
export function izinliKoken(gelen: string, yapilandirilan: string): string | null {
  if (yapilandirilan === "" || gelen === "") return null;
  return gelen === yapilandirilan ? gelen : null;
}

// API yanıtı belge değil veri taşır: gömülemez, hiçbir kaynak yüklenemez.
const basliklar = secureHeaders({
  contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
});

const kokenler = cors({
  origin: (gelen, c) => izinliKoken(gelen, c.get("env").ALLOWED_ORIGIN),
  allowMethods: ["GET", "HEAD", "POST", "OPTIONS"],
  allowHeaders: ["content-type", "idempotency-key", "x-request-id"],
  exposeHeaders: ["x-request-id", "retry-after"],
  maxAge: 600,
});

// Sıralı ara katmanlar; requestContext'ten sonra bağlanır (env doğrulanmış olmalı):
// app.use("*", ...guvenlik). Ön kontrol (OPTIONS) yanıtı da güvenlik başlıklarını alır.
export const guvenlik: MiddlewareHandler<AppEnv>[] = [basliklar, kokenler];
