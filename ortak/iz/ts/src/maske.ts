// Maskeleme: gizli alan adları ve e-posta/telefon değerleri -> ***
export const MASKE = "***";
const ALAN = /(token|secret|password|passwd|sifre|şifre|parola|api[_-]?key|private[_-]?key|anahtar)/i;
const EPOSTA = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const TELEFON = /\+?\d[\d\s\-()]{7,}\d/g;

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export function maskeleMetin(s: string): string {
  return s.replace(EPOSTA, MASKE).replace(TELEFON, MASKE);
}

export function maskele(v: Json): Json {
  if (Array.isArray(v)) return v.map(maskele);
  if (typeof v === "string") return maskeleMetin(v);
  if (v !== null && typeof v === "object") {
    const o: { [k: string]: Json } = {};
    for (const [k, x] of Object.entries(v)) o[k] = ALAN.test(k) ? MASKE : maskele(x);
    return o;
  }
  return v;
}
