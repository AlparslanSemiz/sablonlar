import { describe, expect, it } from "vitest";
import {
  base64url,
  epostaAyristir,
  oturumDurumu,
  ozetBicimle,
  ozetCoz,
  PAROLA_MAKS,
  PAROLA_MIN,
  parolaDenetle,
  sabitZamanliEsit,
  sonKullanmaHesapla,
  yenidenOzetlenmeli,
} from "./core";

const GUN = 86_400_000;

describe("epostaAyristir", () => {
  it("boşlukları kırpar ve küçük harfe çevirir", () => {
    expect(epostaAyristir("  Ali@Ornek.Example ")).toEqual({
      ok: true,
      value: "ali@ornek.example",
    });
  });
  it("boş, biçimsiz ve çok uzun adresi reddeder", () => {
    expect(epostaAyristir(" ").ok).toBe(false);
    for (const kotu of ["ali", "ali@", "@ornek.example", "a b@c.example", "ali@ornek"]) {
      expect(epostaAyristir(kotu).ok).toBe(false);
    }
    expect(epostaAyristir(`${"a".repeat(250)}@b.example`).ok).toBe(false);
  });
});

describe("parolaDenetle", () => {
  it("sınırları uygular", () => {
    expect(parolaDenetle("a".repeat(PAROLA_MIN - 1)).ok).toBe(false);
    expect(parolaDenetle("a".repeat(PAROLA_MIN)).ok).toBe(true);
    expect(parolaDenetle("a".repeat(PAROLA_MAKS)).ok).toBe(true);
    expect(parolaDenetle("a".repeat(PAROLA_MAKS + 1)).ok).toBe(false);
  });
});

describe("özet biçimi", () => {
  it("biçimle ve çöz birbirinin tersidir", () => {
    const p = { tekrar: 100000, tuz: "dHV6", ozet: "b3pldA" };
    expect(ozetCoz(ozetBicimle(p))).toEqual(p);
    expect(ozetBicimle(p)).toBe("pbkdf2-sha256$100000$dHV6$b3pldA");
  });
  it("bozuk özetleri reddeder", () => {
    for (const kotu of [
      "",
      "bcrypt$10$a$b",
      "pbkdf2-sha256$x$a$b",
      "pbkdf2-sha256$0$a$b",
      "pbkdf2-sha256$1.5$a$b",
      "pbkdf2-sha256$10$$b",
      "pbkdf2-sha256$10$a$",
      "pbkdf2-sha256$10$a$b$c",
    ]) {
      expect(ozetCoz(kotu)).toBeUndefined();
    }
  });
  it("düşük tekrarlı ya da çözülemeyen özet yeniden üretilmeli", () => {
    expect(yenidenOzetlenmeli("pbkdf2-sha256$1000$a$b", 100000)).toBe(true);
    expect(yenidenOzetlenmeli("pbkdf2-sha256$100000$a$b", 100000)).toBe(false);
    expect(yenidenOzetlenmeli("bozuk", 100000)).toBe(true);
  });
});

describe("sabitZamanliEsit", () => {
  it("içerik ve uzunluk farkını yakalar", () => {
    expect(sabitZamanliEsit(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(sabitZamanliEsit(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(sabitZamanliEsit(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
  });
});

describe("base64url", () => {
  it("dolgu ve +/ karakterleri olmadan kodlar", () => {
    expect(base64url(new Uint8Array([251, 255, 191]))).toBe("-_-_");
    expect(base64url(new Uint8Array([1]))).toBe("AQ");
  });
});

describe("oturum süresi", () => {
  const oturum = (sonKullanma: number) => ({ id: "x", kullaniciId: "k", sonKullanma });
  it("son kullanma gün sayısı kadar ileridedir", () => {
    expect(sonKullanmaHesapla(1000, 30)).toBe(1000 + 30 * GUN);
  });
  it("süresi dolan geçersiz, yarısı geçen uzatılmalı, taze olan geçerli", () => {
    expect(oturumDurumu(oturum(1000), 1000, 30)).toBe("gecersiz");
    expect(oturumDurumu(oturum(1000 + 14 * GUN), 1000, 30)).toBe("uzatilmali");
    expect(oturumDurumu(oturum(1000 + 15 * GUN), 1000, 30)).toBe("gecerli");
    expect(oturumDurumu(oturum(1000 + 29 * GUN), 1000, 30)).toBe("gecerli");
  });
});
