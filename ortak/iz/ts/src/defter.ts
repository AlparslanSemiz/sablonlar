// Karar defteri: append-only JSONL, her kayıt öncekinin sha256'sını taşır (Python ile aynı biçim).
import { createHash } from "node:crypto";
import {
  appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync,
} from "node:fs";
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

const KILIT_BEKLEME_MS = 10_000;
const KILIT_ESKI_MS = 30_000;

function uyu(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// O_EXCL kilit dosyası: `${yol}.kilit`. Python tarafı flock kullanır; iki dil birbirini dışlamaz.
function kilitAl(yol: string): string {
  const kilit = `${yol}.kilit`;
  const son = Date.now() + KILIT_BEKLEME_MS;
  for (let deneme = 0; ; deneme++) {
    try {
      closeSync(openSync(kilit, "wx"));
      return kilit;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    try {
      if (Date.now() - statSync(kilit).mtimeMs > KILIT_ESKI_MS) unlinkSync(kilit);
    } catch {
      // kilit bu arada bırakıldı
    }
    if (Date.now() > son) throw new DefterHatasi(`kilit alınamadı: ${kilit}`);
    uyu(Math.min(50, 10 + deneme * 5));
  }
}

function kilitBirak(kilit: string): void {
  try {
    unlinkSync(kilit);
  } catch {
    // zaten yok
  }
}

/** Çapa dosyası: son kaydın hash'i (defter.jsonl -> defter.son); kuyruk kesmeyi dogrula() yakalar. */
export function capaYolu(yol: string): string {
  return yol.replace(/\.[^./\\]*$/, "") + ".son";
}

function capaYaz(yol: string, hash: string): void {
  const c = capaYolu(yol);
  writeFileSync(`${c}.tmp`, hash + "\n", "utf8");
  renameSync(`${c}.tmp`, c);
}

function ekleKilitli(
  yol: string, tur: string, ozne: string, karar: string, gerekce: string, kim: string, anahtar: string, zaman?: string,
): Kayit {
  const hatalar = dogrula(yol);
  if (hatalar.length) throw new DefterHatasi(`defter bozuk, ekleme reddedildi: ${hatalar[0]}`);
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
  appendFileSync(yol, kanonik({ ...kayit }) + "\n", "utf8");
  capaYaz(yol, kayit.hash);
  return kayit;
}

export function ekle(
  yol: string, tur: string, ozne: string, karar: string, gerekce: string, kim: string, anahtar: string, zaman?: string,
): Kayit {
  mkdirSync(dirname(yol), { recursive: true });
  const kilit = kilitAl(yol);
  try {
    return ekleKilitli(yol, tur, ozne, karar, gerekce, kim, anahtar, zaman);
  } finally {
    kilitBirak(kilit);
  }
}

/** Hata listesi (ilk bozuk satırda durur); boşsa zincir sağlam. */
export function dogrula(yol: string): string[] {
  let onceki = SIFIR;
  const gorulen = new Set<string>();
  const gorulenHash = new Set<string>();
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
    gorulenHash.add(onceki);
  }
  const c = capaYolu(yol);
  if (existsSync(c)) {
    const son = readFileSync(c, "utf8").trim();
    // Çapa zincirde olmalı (yazım çökmesinde defter çapadan en çok bir kayıt ileride olabilir).
    if (!gorulenHash.has(son)) return [`çapa uyuşmuyor: son kayıt ${son.slice(0, 12)} defterde yok (kuyruk kesilmiş olabilir)`];
  }
  return [];
}
