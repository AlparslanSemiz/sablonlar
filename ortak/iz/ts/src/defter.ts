// Karar defteri: append-only JSONL, her kayıt öncekinin sha256'sını taşır (Python ile aynı biçim).
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

export const SIFIR = "0".repeat(64);
const ALANLAR = ["sira", "onceki", "tur", "ozne", "karar", "gerekce", "kim", "anahtar", "zaman"] as const;

export class DefterHatasi extends Error {}

export interface Kayit {
  sira: number;
  onceki: string;
  tur: string;
  ozne: string;
  karar: string;
  gerekce: string;
  kim: string;
  anahtar: string;
  zaman: string;
  hash: string;
}

// Anahtarlar sıralı, boşluksuz, ASCII dışı olduğu gibi (Python: sort_keys, ensure_ascii=False).
export function kanonik(o: Record<string, unknown>): string {
  const s: Record<string, unknown> = {};
  for (const k of Object.keys(o).sort()) s[k] = o[k];
  return JSON.stringify(s);
}

export function ozet(k: Record<string, unknown>): string {
  const { hash: _h, ...govde } = k;
  return createHash("sha256").update(kanonik(govde), "utf8").digest("hex");
}

function satirlar(yol: string): string[] {
  return existsSync(yol) ? readFileSync(yol, "utf8").split("\n").filter((s) => s !== "") : [];
}

export function ekle(
  yol: string, tur: string, ozne: string, karar: string, gerekce: string, kim: string, anahtar: string, zaman?: string,
): Kayit {
  const sat = satirlar(yol);
  let onceki = SIFIR;
  for (const s of sat) {
    const k = JSON.parse(s) as Kayit;
    if (k.anahtar === anahtar) throw new DefterHatasi(`anahtar zaten var: ${anahtar}`);
    onceki = k.hash;
  }
  const govde = {
    sira: sat.length + 1, onceki, tur, ozne, karar, gerekce, kim, anahtar,
    zaman: zaman ?? new Date().toISOString().replace(/\.\d+Z$/, "Z"),
  };
  const kayit: Kayit = { ...govde, hash: ozet(govde) };
  mkdirSync(dirname(yol), { recursive: true });
  appendFileSync(yol, kanonik({ ...kayit }) + "\n", "utf8");
  return kayit;
}

/** Hata listesi (ilk bozuk satırda durur); boşsa zincir sağlam. */
export function dogrula(yol: string): string[] {
  let onceki = SIFIR;
  const gorulen = new Set<string>();
  const sat = satirlar(yol);
  for (let i = 0; i < sat.length; i++) {
    const n = i + 1;
    let k: Record<string, unknown>;
    try {
      const j: unknown = JSON.parse(sat[i] as string);
      if (j === null || typeof j !== "object" || Array.isArray(j)) throw new Error();
      k = j as Record<string, unknown>;
    } catch {
      return [`satır ${n}: JSON değil`];
    }
    const eksik = [...ALANLAR, "hash"].filter((a) => !(a in k));
    if (eksik.length) return [`satır ${n}: eksik alan ${eksik.join(",")}`];
    if (k.sira !== n) return [`satır ${n}: sıra ${String(k.sira)} beklenen ${n}`];
    if (k.onceki !== onceki) return [`satır ${n}: önceki özet uyuşmuyor`];
    if (k.hash !== ozet(k)) return [`satır ${n}: özet uyuşmuyor`];
    if (gorulen.has(k.anahtar as string)) return [`satır ${n}: anahtar tekrarı ${String(k.anahtar)}`];
    gorulen.add(k.anahtar as string);
    onceki = k.hash as string;
  }
  return [];
}
