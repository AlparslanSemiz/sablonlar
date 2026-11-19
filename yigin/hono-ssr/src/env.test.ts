import { describe, expect, it } from "vitest";
import { PAROLA_TEKRAR_MAKS, parseEnv } from "./env";

describe("parseEnv", () => {
  it("varsayılanlar: üretim tekrar sayısı Workers üst sınırıdır, oturum 30 gün", () => {
    const env = parseEnv({ ENVIRONMENT: "production" });
    expect(env.PAROLA_TEKRAR).toBe(100_000);
    expect(PAROLA_TEKRAR_MAKS).toBe(100_000);
    expect(env.OTURUM_GUN).toBe(30);
  });

  it("Workers'ın reddettiği tekrar sayısı (100000 üstü) ve çok düşük değer açılışta reddedilir", () => {
    expect(() => parseEnv({ ENVIRONMENT: "test", PAROLA_TEKRAR: "100001" })).toThrow(
      /PAROLA_TEKRAR/,
    );
    expect(() => parseEnv({ ENVIRONMENT: "test", PAROLA_TEKRAR: "999" })).toThrow(/PAROLA_TEKRAR/);
  });

  it("bilinmeyen ortam adı reddedilir", () => {
    expect(() => parseEnv({ ENVIRONMENT: "dev" })).toThrow(/ENVIRONMENT/);
  });
});
