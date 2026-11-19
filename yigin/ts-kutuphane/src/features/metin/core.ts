// Saf çekirdek: ortam, G/Ç ve framework bilmez (kural 1). Beklenen hatalar Result olarak döner.
import { err, ok, type Result } from "../../shared/result.js";

export type SlugHatasi = "bos-girdi" | "cok-uzun";

/** Slug'ın en çok karakter sayısı (öntanım). */
export const EN_UZUN_SLUG = 80;

// Türkçe ve yaygın Latin harfleri ASCII karşılığına; geri kalan aksanlar NFKD ile atılır.
const HARFLER: Readonly<Record<string, string>> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
};
const AKSAN = /[̀-ͯ]/g;
const AYRAC_DISI = /[^a-z0-9]+/g;
const UC_TIRE = /^-+|-+$/g;

/**
 * Metni URL'de kullanılabilir slug'a çevirir: küçük harf (Türkçe kurallı), ASCII, tek tire.
 * Boş sonuç `bos-girdi`, `enUzun`'dan uzun sonuç `cok-uzun` hatası döner.
 */
export function slugla(metin: string, enUzun: number = EN_UZUN_SLUG): Result<string, SlugHatasi> {
  const kucuk = metin.toLocaleLowerCase("tr-TR");
  const ascii = Array.from(kucuk, (h) => HARFLER[h] ?? h)
    .join("")
    .normalize("NFKD")
    .replace(AKSAN, "");
  const slug = ascii.replace(AYRAC_DISI, "-").replace(UC_TIRE, "");
  if (slug === "") return err("bos-girdi");
  if (slug.length > enUzun) return err("cok-uzun");
  return ok(slug);
}
