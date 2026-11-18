import { describe, expect, it } from "vitest";
import { err, ok } from "../../shared/result";
import { generateCode, type Link, type LinkStore, parseCustomCode, parseTargetUrl } from "./core";
import { createLink, type LinkDeps, listLinks } from "./use-cases";

// Sahte store: veritabanı yok, port'un davranışı bellekte.
function fakeStore(): LinkStore & { rows: Link[] } {
  const rows: Link[] = [];
  return {
    rows,
    async insert(link) {
      if (rows.some((r) => r.code === link.code)) return err("code_taken");
      rows.push(link);
      return ok(link);
    },
    async list(limit) {
      return rows.slice(0, limit);
    },
  };
}

function deps(store: LinkStore, bytes: number[] = [0, 1, 2, 3, 4, 5, 6, 7]): LinkDeps {
  return {
    store,
    newId: () => "id-1",
    randomBytes: () => Uint8Array.from(bytes),
    now: () => new Date("2026-01-02T03:04:05.000Z"),
  };
}

describe("parseTargetUrl", () => {
  it("https ve http adreslerini kabul eder", () => {
    expect(parseTargetUrl("https://example.com/a?b=1")).toEqual(ok("https://example.com/a?b=1"));
    expect(parseTargetUrl("http://example.com")).toEqual(ok("http://example.com/"));
  });

  it.each([
    "javascript:alert(1)",
    "ftp://example.com",
    "https://kullanici:sifre@example.com",
    "https://kullanici@example.com",
    "https://:sifre@example.com",
    "adres degil",
    "",
  ])("reddeder: %s", (girdi) => {
    expect(parseTargetUrl(girdi)).toEqual(err("invalid_url"));
  });

  it("çok uzun adresi reddeder, sınırdakini kabul eder", () => {
    const taban = "https://example.com/";
    expect(parseTargetUrl(taban + "a".repeat(2048 - taban.length)).ok).toBe(true);
    expect(parseTargetUrl(taban + "a".repeat(2049 - taban.length))).toEqual(err("invalid_url"));
  });
});

describe("parseCustomCode", () => {
  it("3-32 karakter harf, rakam, tire, alt çizgi kabul eder", () => {
    expect(parseCustomCode("abc")).toEqual(ok("abc"));
    expect(parseCustomCode("a".repeat(32)).ok).toBe(true);
    expect(parseCustomCode("Ab_c-9")).toEqual(ok("Ab_c-9"));
  });

  it.each(["ab", "a".repeat(33), "boşluk var", "ü-kod", ""])("reddeder: %s", (girdi) => {
    expect(parseCustomCode(girdi)).toEqual(err("invalid_code"));
  });
});

describe("generateCode", () => {
  it("7 karakter üretir ve aynı girdiden aynı kodu verir", () => {
    const bytes = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(generateCode(bytes)).toHaveLength(7);
    expect(generateCode(bytes)).toBe(generateCode(bytes));
  });
});

describe("createLink", () => {
  it("geçerli adresle kayıt oluşturur", async () => {
    const store = fakeStore();
    const sonuc = await createLink(deps(store), { url: "https://example.com" });
    expect(sonuc.ok).toBe(true);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({
      id: "id-1",
      url: "https://example.com/",
      createdAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("özel kodu kullanır, çakışmada code_taken döner", async () => {
    const store = fakeStore();
    const ilk = await createLink(deps(store), { url: "https://example.com", code: "benim" });
    expect(ilk.ok && ilk.value.code).toBe("benim");
    const ikinci = await createLink(deps(store), { url: "https://example.org", code: "benim" });
    expect(ikinci).toEqual(err("code_taken"));
    expect(store.rows).toHaveLength(1);
  });

  it("geçersiz adres ya da kodda store'a dokunmaz", async () => {
    const store = fakeStore();
    expect(await createLink(deps(store), { url: "ftp://x" })).toEqual(err("invalid_url"));
    expect(await createLink(deps(store), { url: "https://x.io", code: "a" })).toEqual(
      err("invalid_code"),
    );
    expect(store.rows).toHaveLength(0);
  });

  it("üretilen kod çakışırsa 3 denemeden sonra vazgeçer", async () => {
    const store = fakeStore();
    await createLink(deps(store), { url: "https://example.com" }); // sabit baytlar aynı kodu üretir
    const sonuc = await createLink(deps(store), { url: "https://example.org" });
    expect(sonuc).toEqual(err("code_taken"));
  });
});

describe("listLinks", () => {
  it("limiti store'a iletir", async () => {
    const store = fakeStore();
    await createLink(deps(store), { url: "https://a.io", code: "aaa" });
    await createLink(deps(store), { url: "https://b.io", code: "bbb" });
    expect(await listLinks(deps(store), 1)).toHaveLength(1);
  });
});
