// Maskeleme: gizli alan adları, e-posta/telefon ve bilinen sır önekleri -> ***
export const MASKE = "***";
const ALAN = /(token|secret|password|passwd|sifre|şifre|parola|api[_-]?key|private[_-]?key|anahtar)/i;
const EPOSTA = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Sıra önemli: Bearer önce, telefon en sonda.
const SIRLAR: RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bsk-[A-Za-z0-9_-]{16,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]*){0,2}/g,
];
// Telefon: + ile ya da başında 0 ile başlar; tarih (2026-11-19, 19.11.2026, 01-02-2026) ve uzun sayı/özet değildir.
const TELEFON = new RegExp(
  String.raw`(?<![\w.:+/-])(?!\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d\d-\d\d)` +
    String.raw`(?:\+\d{1,3}|0)[\s\-()]*\d[\d\s\-()]{5,}\d(?!\w)`,
  "g",
);

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export function maskeleMetin(s: string): string {
  let r = s;
  for (const d of SIRLAR) r = r.replace(d, MASKE);
  return r.replace(EPOSTA, MASKE).replace(TELEFON, MASKE);
}

// Girdi Json tipli ama çalışma anında bigint/Date/Error/Map gelebilir: metne çevrilip maskelenir.
export function maskele(v: unknown, goruldu: WeakSet<object> = new WeakSet()): Json {
  if (v === null || v === undefined) return null;
  if (typeof v === "boolean" || typeof v === "number") return v;
  if (typeof v === "string") return maskeleMetin(v);
  if (typeof v === "object") {
    if (goruldu.has(v)) return "[döngü]";
    if (Array.isArray(v)) {
      goruldu.add(v);
      return v.map((x) => maskele(x, goruldu));
    }
    const proto: unknown = Object.getPrototypeOf(v);
    if (proto === Object.prototype || proto === null) {
      goruldu.add(v);
      const o: { [k: string]: Json } = {};
      for (const [k, x] of Object.entries(v)) o[k] = ALAN.test(k) ? MASKE : maskele(x, goruldu);
      return o;
    }
  }
  try {
    return maskeleMetin(v instanceof Date ? v.toISOString() : String(v));
  } catch {
    return "[serileştirilemedi]";
  }
}
