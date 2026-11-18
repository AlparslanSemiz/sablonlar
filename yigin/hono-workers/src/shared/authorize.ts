import { err, ok, type Result } from "./result";

// Tek merkezi yetki fonksiyonu iskeleti (MIMARI Adım 1, #5). Saf: G/Ç ve çerçeve yok.
// Varsayılan olarak reddeder: kimlik yoksa, eylem politikada yoksa ya da rol eşleşmiyorsa hata.
// Kimlik doğrulama (jeton → Kimlik) ürüne aittir; bu fonksiyon yalnız "yapabilir mi?" sorar.
export type Kimlik = { readonly id: string; readonly roller: readonly string[] };

// eylem ("links:create") → o eylemi yapabilen roller. Listede olmayan eylem yasaktır.
export type Politika = Readonly<Record<string, readonly string[]>>;

export type YetkiHatasi = { kind: "kimlik-yok" } | { kind: "yasak"; eylem: string };

export function authorize(
  kimlik: Kimlik | undefined,
  eylem: string,
  politika: Politika,
): Result<Kimlik, YetkiHatasi> {
  if (!kimlik) return err({ kind: "kimlik-yok" });
  // hasOwn: "constructor", "__proto__" gibi eylem adları prototipten izin devralamaz.
  const izinliRoller = Object.hasOwn(politika, eylem) ? politika[eylem] : undefined;
  const izinli = izinliRoller?.some((rol) => kimlik.roller.includes(rol)) ?? false;
  return izinli ? ok(kimlik) : err({ kind: "yasak", eylem });
}
