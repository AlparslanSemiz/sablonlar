import { z } from "zod";

// Workers PBKDF2 en çok 100000 tekrar kabul eder (docs/adr/0003); üstü çalışma zamanında hata verir.
export const PAROLA_TEKRAR_MAKS = 100_000;

// Ortam değişkenleri ilk istekte doğrulanır; eksik ya da hatalı değer canlıda sürpriz olmaz,
// açılışta patlar. Gerçek sırlar burada değil `wrangler secret`'ta.
const envSchema = z.object({
  ENVIRONMENT: z.enum(["development", "test", "staging", "production"]),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  PAROLA_TEKRAR: z.coerce
    .number()
    .int()
    .min(1000)
    .max(PAROLA_TEKRAR_MAKS)
    .default(PAROLA_TEKRAR_MAKS),
  OTURUM_GUN: z.coerce.number().int().min(1).max(365).default(30),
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
