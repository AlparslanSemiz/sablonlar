import { z } from "zod";

// Ortam değişkenleri uygulama ilk istekte ayağa kalkarken doğrulanır; eksik ya da hatalı
// değer canlıda sürpriz olmaz, açılışta patlar. Gerçek sırlar burada değil `wrangler secret`'ta.
const envSchema = z.object({
  ENVIRONMENT: z.enum(["development", "test", "production"]),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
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
