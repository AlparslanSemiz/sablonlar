import type { ZodType } from "zod";

/** URL parametresi bir sınırdır: zod ile ayrıştır, geçersizse yok say. */
export function readParam<T>(search: string, name: string, schema: ZodType<T>): T | undefined {
  const raw = new URLSearchParams(search).get(name);
  if (raw === null) return undefined;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}
