import { z } from "zod";
import en from "./en.json";
import tr from "./tr.json";

export const LocaleSchema = z.enum(["tr", "en"]);
export type Locale = z.infer<typeof LocaleSchema>;
export type MessageKey = keyof typeof tr;

// tr.json anahtar kaynağıdır; en.json aynı anahtarlara sahip olmak zorunda (tip hatası verir).
const catalogs: Record<Locale, Record<MessageKey, string>> = { tr, en };

let current: Locale = "tr";

export function setLocale(locale: Locale): void {
  current = locale;
  if (typeof document !== "undefined") document.documentElement.lang = locale;
}

export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  const template = catalogs[current][key];
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => String(vars[name] ?? whole));
}
