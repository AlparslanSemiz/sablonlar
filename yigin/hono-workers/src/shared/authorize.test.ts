import { describe, expect, it } from "vitest";
import { authorize, type Kimlik, type Politika } from "./authorize";

const politika: Politika = {
  "links:create": ["admin", "member"],
  "links:delete": ["admin"],
  "links:bos": [],
};
const admin: Kimlik = { id: "u1", roller: ["admin"] };
const uye: Kimlik = { id: "u2", roller: ["member"] };
const rolsuz: Kimlik = { id: "u3", roller: [] };

describe("authorize (varsayılan: reddet)", () => {
  it("kimlik yoksa reddeder", () => {
    expect(authorize(undefined, "links:create", politika)).toEqual({
      ok: false,
      error: { kind: "kimlik-yok" },
    });
  });

  it("rolü eylemi yapabiliyorsa kimliği döndürür", () => {
    expect(authorize(admin, "links:delete", politika)).toEqual({ ok: true, value: admin });
    expect(authorize(uye, "links:create", politika)).toEqual({ ok: true, value: uye });
  });

  it("rol eşleşmezse reddeder", () => {
    expect(authorize(uye, "links:delete", politika)).toEqual({
      ok: false,
      error: { kind: "yasak", eylem: "links:delete" },
    });
  });

  it("politikada olmayan eylemi admin için bile reddeder", () => {
    expect(authorize(admin, "links:bilinmiyor", politika).ok).toBe(false);
  });

  it("rolü olmayan kimlik hiçbir şey yapamaz", () => {
    expect(authorize(rolsuz, "links:create", politika).ok).toBe(false);
  });

  it("boş izinli rol listesi herkesi reddeder", () => {
    expect(authorize(admin, "links:bos", politika).ok).toBe(false);
  });

  it("boş politika her şeyi reddeder", () => {
    expect(authorize(admin, "links:create", {}).ok).toBe(false);
  });

  it("prototip adlı eylemler izin devralamaz", () => {
    for (const eylem of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect(authorize(admin, eylem, politika).ok).toBe(false);
    }
  });
});
