import { base64url, type Kripto, ozetBicimle, ozetCoz, sabitZamanliEsit } from "./core";

// Adaptör: WebCrypto (Workers yerleşik). PBKDF2-SHA256, 16 bayt tuz, 32 bayt özet.
// Workers PBKDF2'de en çok 100000 tekrar kabul eder (src/env.ts, docs/adr/0003).
const TUZ_BAYT = 16;
const OZET_BIT = 256;
const kodlayici = new TextEncoder();

function base64urlCoz(metin: string): Uint8Array {
  const b64 = metin.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(b64), (k) => k.charCodeAt(0));
}

async function pbkdf2(parola: string, tuz: Uint8Array, tekrar: number): Promise<Uint8Array> {
  const anahtar = await crypto.subtle.importKey("raw", kodlayici.encode(parola), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bitler = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: tuz, iterations: tekrar },
    anahtar,
    OZET_BIT,
  );
  return new Uint8Array(bitler);
}

export function createWebCryptoKripto(): Kripto {
  return {
    async parolaOzetle(parola, tekrar) {
      const tuz = crypto.getRandomValues(new Uint8Array(TUZ_BAYT));
      const ozet = await pbkdf2(parola, tuz, tekrar);
      return ozetBicimle({ tekrar, tuz: base64url(tuz), ozet: base64url(ozet) });
    },
    async parolaDogrula(parola, kayitli) {
      const p = ozetCoz(kayitli);
      if (p === undefined) return false;
      const hesaplanan = await pbkdf2(parola, base64urlCoz(p.tuz), p.tekrar);
      return sabitZamanliEsit(hesaplanan, base64urlCoz(p.ozet));
    },
    async belirtecOzetle(belirtec) {
      const ozet = new Uint8Array(
        await crypto.subtle.digest("SHA-256", kodlayici.encode(belirtec)),
      );
      return Array.from(ozet, (b) => b.toString(16).padStart(2, "0")).join("");
    },
  };
}
