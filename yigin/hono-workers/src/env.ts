import { z } from "zod";

// CORS için tek köken: şema + sunucu adı (+ isteğe bağlı port), yol/sorgu/son eğik çizgi yok.
// Boş değer geçerlidir ve "hiçbir köken izin almaz" demektir (güvenli varsayılan).
export function gecerliKoken(deger: string): boolean {
  if (deger === "") return true;
  try {
    const url = new URL(deger);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === deger;
  } catch {
    return false;
  }
}

// Ortam değişkenleri uygulama ilk istekte ayağa kalkarken doğrulanır; eksik ya da hatalı
// değer canlıda sürpriz olmaz, açılışta patlar. Gerçek sırlar burada değil `wrangler secret`'ta.
const envSchema = z.object({
  ENVIRONMENT: z.enum(["development", "test", "staging", "production"]),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  ALLOWED_ORIGIN: z
    .string()
    .default("")
    .refine(gecerliKoken, "Tek bir köken olmalı (ör. https://urun.example.com) ya da boş"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): Env {
  const sonuc = envSchema.safeParse(raw);
  if (!sonuc.success) {
    const alanlar = sonuc.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Geçersiz ortam değişkenleri: ${alanlar}`);
  }
  return sonuc.data;
}
