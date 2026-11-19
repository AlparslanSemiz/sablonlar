import { describe, expect, it } from "vitest";
import { PAROLA_TEKRAR_MAKS } from "../../env";
import { ozetCoz } from "./core";
import { createWebCryptoKripto } from "./kripto-webcrypto";

// Gerçek workerd WebCrypto: üretim tekrar sayısı (100000) çalışır. Canlı Workers 100000'in üstünü
// reddeder; yerel workerd sınırı uygulamaz, bu yüzden üst sınır src/env.ts'te denetlenir (env.test.ts).
const kripto = createWebCryptoKripto();

describe("WebCrypto kripto adaptörü", () => {
  it("üretim tekrar sayısıyla özetler ve doğrular; yanlış parolayı reddeder", async () => {
    const ozet = await kripto.parolaOzetle("dogru-parola-123", PAROLA_TEKRAR_MAKS);
    expect(ozetCoz(ozet)?.tekrar).toBe(100_000);
    expect(await kripto.parolaDogrula("dogru-parola-123", ozet)).toBe(true);
    expect(await kripto.parolaDogrula("yanlis-parola-1", ozet)).toBe(false);
  });

  it("aynı parola her seferinde farklı tuzla farklı özet verir", async () => {
    const a = await kripto.parolaOzetle("parola-parola", 1000);
    const b = await kripto.parolaOzetle("parola-parola", 1000);
    expect(a).not.toBe(b);
  });

  it("çözülemeyen özet doğrulanmaz", async () => {
    expect(await kripto.parolaDogrula("x", "bozuk")).toBe(false);
  });

  it("belirteç özeti 64 haneli onaltılık SHA-256'dır", async () => {
    expect(await kripto.belirtecOzetle("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
