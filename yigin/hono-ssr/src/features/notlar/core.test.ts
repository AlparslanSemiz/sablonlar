import { describe, expect, it } from "vitest";
import { authorize } from "../../shared/authorize";
import { METIN_MAKS, metinAyristir, POLITIKA } from "./core";

describe("metinAyristir", () => {
  it("kırpar; boş ve çok uzun metni reddeder", () => {
    expect(metinAyristir("  merhaba ")).toEqual({ ok: true, value: "merhaba" });
    expect(metinAyristir("   ").ok).toBe(false);
    expect(metinAyristir("a".repeat(METIN_MAKS)).ok).toBe(true);
    expect(metinAyristir("a".repeat(METIN_MAKS + 1)).ok).toBe(false);
  });
});

describe("POLITIKA", () => {
  it("üye okur ve yazar; rolsüz ve bilinmeyen eylem reddedilir", () => {
    const uye = { id: "u", roller: ["uye"] };
    expect(authorize(uye, "notlar:oku", POLITIKA).ok).toBe(true);
    expect(authorize(uye, "notlar:yaz", POLITIKA).ok).toBe(true);
    expect(authorize({ id: "r", roller: [] }, "notlar:yaz", POLITIKA).ok).toBe(false);
    expect(authorize(uye, "notlar:yonet", POLITIKA).ok).toBe(false);
  });
});
