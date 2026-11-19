// Adım günlüğü: .iz/kosular/<kosu>.jsonl (git dışı). Python ile aynı kayıt biçimi.
import { createHash, randomBytes } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Json, maskele } from "./maske.js";

const ust = new AsyncLocalStorage<string>();

export function uuid7(): string {
  const b = randomBytes(16);
  b.writeUIntBE(Date.now(), 0, 6);
  b[6] = ((b[6] as number) & 0x0f) | 0x70;
  b[8] = ((b[8] as number) & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function dosyaSha256(yol: string): string | null {
  try {
    if (!statSync(yol).isFile()) return null;
  } catch {
    return null;
  }
  return createHash("sha256").update(readFileSync(yol)).digest("hex");
}

function aracSurumu(): string | null {
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

export interface AdimSecenek {
  girdiler?: string[];
  nitelikler?: Json;
  kok?: string;
  kosu?: string;
}

export class AdimBaglami {
  readonly ciktilar: string[] = [];
  cikti(yol: string): void {
    this.ciktilar.push(yol);
  }
}

const iso = (t: number) => new Date(t).toISOString();

export async function adim<T>(ad: string, sec: AdimSecenek, f: (a: AdimBaglami) => Promise<T> | T): Promise<T> {
  const kok = sec.kok ?? process.env.IZ_DIZIN ?? ".iz";
  const kosu = sec.kosu ?? process.env.IZ_KOSU ?? uuid7();
  const id = randomBytes(8).toString("hex");
  const ustId = ust.getStore() ?? null;
  const a = new AdimBaglami();
  const t0 = Date.now();
  let hata: string | null = null;
  try {
    return await ust.run(id, () => f(a));
  } catch (e) {
    hata = e instanceof Error ? e.constructor.name : "Error";
    throw e;
  } finally {
    const t1 = Date.now();
    const kayit = {
      kosu, adim: id, ust: ustId, ad, baslangic: iso(t0), bitis: iso(t1), sure_ms: t1 - t0,
      sonuc: hata ? "hata" : "tamam", hata,
      girdi: (sec.girdiler ?? []).map((yol) => ({ yol, sha256: dosyaSha256(yol) })),
      cikti: a.ciktilar.map((yol) => ({ yol, sha256: dosyaSha256(yol) })),
      arac_surumu: aracSurumu(), nitelikler: maskele(sec.nitelikler ?? {}),
    };
    mkdirSync(join(kok, "kosular"), { recursive: true });
    appendFileSync(join(kok, "kosular", `${kosu}.jsonl`), JSON.stringify(kayit) + "\n", "utf8");
  }
}
