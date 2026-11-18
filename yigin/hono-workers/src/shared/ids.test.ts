import { describe, expect, it } from "vitest";
import { codeFromBytes, uuidV7 } from "./ids";

const UUIDV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sabitRastgele = (deger: number) => (n: number) => new Uint8Array(n).fill(deger);

describe("uuidV7", () => {
  it("RFC 9562 biçiminde: sürüm 7, varyant 10", () => {
    const id = uuidV7(() => new Date(1_700_000_000_000), sabitRastgele(0xff));
    expect(id).toMatch(UUIDV7);
  });

  it("ilk 48 bit Unix ms zamanıdır (bilinen değer)", () => {
    // 0x018bcfe56800 = 1_700_000_000_000 ms
    const id = uuidV7(() => new Date(1_700_000_000_000), sabitRastgele(0));
    expect(id).toBe("018bcfe5-6800-7000-8000-000000000000");
  });

  it("rastgele baytlar 74 bite taşınır, sürüm/varyant bitleri bozulmaz", () => {
    const id = uuidV7(() => new Date(0), sabitRastgele(0xff));
    expect(id).toBe("00000000-0000-7fff-bfff-ffffffffffff");
  });

  it("zaman ilerledikçe metin sırası da ilerler", () => {
    const rnd = sabitRastgele(0x55);
    const idler = [1_000, 2_000, 70_000, 5_000_000_000].map((ms) =>
      uuidV7(() => new Date(ms), rnd),
    );
    expect([...idler].sort()).toEqual(idler);
  });

  it("2^48-1 ms üst sınırını kabul eder", () => {
    const id = uuidV7(() => new Date(2 ** 48 - 1), sabitRastgele(0));
    expect(id.startsWith("ffffffff-ffff-7")).toBe(true);
  });

  it("aralık dışı ya da geçersiz zamanı reddeder", () => {
    const rnd = sabitRastgele(1);
    expect(() => uuidV7(() => new Date(-1), rnd)).toThrow(RangeError);
    expect(() => uuidV7(() => new Date(2 ** 48), rnd)).toThrow(RangeError);
    expect(() => uuidV7(() => new Date(Number.NaN), rnd)).toThrow(RangeError);
  });

  it("10 baytten az rastgele veriyi reddeder", () => {
    expect(() =>
      uuidV7(
        () => new Date(1),
        (n) => new Uint8Array(n - 1),
      ),
    ).toThrow(RangeError);
  });

  it("kaynaklardan 10 bayt ister", () => {
    let istenen = 0;
    uuidV7(
      () => new Date(1),
      (n) => {
        istenen = n;
        return new Uint8Array(n);
      },
    );
    expect(istenen).toBe(10);
  });
});

describe("codeFromBytes", () => {
  it("baytları alfabeye eşler (32'ye göre devir)", () => {
    expect(codeFromBytes(new Uint8Array([0, 1, 32]))).toBe("aba");
  });
});
