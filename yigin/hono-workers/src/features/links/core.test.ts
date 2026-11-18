import { describe, expect, it } from "vitest";
import { err, ok } from "../../shared/result";
import {
  type Cursor,
  decodeCursor,
  encodeCursor,
  fingerprintOf,
  generateCode,
  IDEMPOTENCY_TTL_MS,
  idempotencyExpiry,
  type Link,
  type LinkStore,
  parseCustomCode,
  parseIdempotencyKey,
  parseTargetUrl,
  replayOf,
  type StoredIdempotency,
  toPage,
} from "./core";
import { createLink, type LinkDeps, listLinks } from "./use-cases";

type FakeStore = LinkStore & { rows: Link[]; keys: StoredIdempotency[] };

const AN = new Date("2026-01-02T03:04:05.000Z");

// Sahte store: veritabanı yok, port'un davranışı bellekte (d1-store.ts ile aynı sözleşme).
function fakeStore(): FakeStore {
  const rows: Link[] = [];
  const keys: StoredIdempotency[] = [];
  const live = (scope: string, key: string, now: string) =>
    keys.find((k) => k.scope === scope && k.key === key && k.expiresAt > now);
  return {
    rows,
    keys,
    async insert(link, idempotency) {
      if (rows.some((r) => r.code === link.code)) return err("code_taken");
      if (idempotency && live(idempotency.scope, idempotency.key, link.createdAt)) {
        return err("code_taken");
      }
      rows.push(link);
      if (idempotency) {
        const i = keys.findIndex((k) => k.scope === idempotency.scope && k.key === idempotency.key);
        if (i >= 0) keys.splice(i, 1); // süresi dolmuş eski kayıt
        keys.push({ ...idempotency, link });
      }
      return ok(link);
    },
    async list(limit, after) {
      const sirali = [...rows].sort((a, b) =>
        `${b.createdAt}|${b.id}`.localeCompare(`${a.createdAt}|${a.id}`),
      );
      const kalan = after
        ? sirali.filter(
            (r) =>
              r.createdAt < after.createdAt || (r.createdAt === after.createdAt && r.id < after.id),
          )
        : sirali;
      return kalan.slice(0, limit);
    },
    async findIdempotency(scope, key, now) {
      return live(scope, key, now);
    },
  };
}

function deps(store: LinkStore, bytes: number[] = [0, 1, 2, 3, 4, 5, 6, 7], now = AN): LinkDeps {
  return {
    store,
    newId: () => "id-1",
    randomBytes: () => Uint8Array.from(bytes),
    now: () => now,
  };
}

function link(n: number): Link {
  const sn = String(n).padStart(2, "0");
  return {
    id: `id-${sn}`,
    code: `kod${sn}`,
    url: "https://a.io/",
    createdAt: `2026-01-01T00:00:${sn}.000Z`,
  };
}

const b64url = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");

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

describe("createLink: Idempotency-Key", () => {
  const girdi = { url: "https://example.com", code: "benim" };
  const anahtar = { scope: "/v1/links", key: "anahtar-1" };

  it("anahtarsız istek anahtar kaydı yazmaz", async () => {
    const store = fakeStore();
    await createLink(deps(store), girdi);
    expect(store.keys).toHaveLength(0);
  });

  it("aynı anahtar ve gövdeyle ilk yanıtı döner, ikinci kayıt oluşmaz", async () => {
    const store = fakeStore();
    const ilk = await createLink(deps(store), { ...girdi, idempotency: anahtar });
    const ikinci = await createLink(
      { ...deps(store), newId: () => "id-2" },
      { ...girdi, idempotency: anahtar },
    );
    expect(ilk.ok && ilk.value.id).toBe("id-1");
    expect(ikinci).toEqual(ilk);
    expect(store.rows).toHaveLength(1);
    expect(store.keys).toHaveLength(1);
    expect(store.keys[0]?.expiresAt).toBe("2026-01-03T03:04:05.000Z");
  });

  it("üretilen koddan gelen kayıt da aynen döner", async () => {
    const store = fakeStore();
    const girdiKodsuz = { url: "https://example.com", idempotency: anahtar };
    const ilk = await createLink(deps(store), girdiKodsuz);
    const ikinci = await createLink(deps(store, [9, 9, 9, 9, 9, 9, 9, 9]), girdiKodsuz);
    expect(ikinci).toEqual(ilk);
    expect(store.rows).toHaveLength(1);
  });

  it("aynı anahtar farklı gövdeyle gelirse idempotency_conflict döner", async () => {
    const store = fakeStore();
    await createLink(deps(store), { ...girdi, idempotency: anahtar });
    const farkliUrl = await createLink(deps(store), {
      url: "https://example.org",
      code: "benim",
      idempotency: anahtar,
    });
    const farkliKod = await createLink(deps(store), {
      url: "https://example.com",
      code: "baska",
      idempotency: anahtar,
    });
    expect(farkliUrl).toEqual(err("idempotency_conflict"));
    expect(farkliKod).toEqual(err("idempotency_conflict"));
    expect(store.rows).toHaveLength(1);
  });

  it("anahtar yol ile kapsamlanır: başka yolda aynı anahtar ayrı kayıttır", async () => {
    const store = fakeStore();
    await createLink(deps(store), { ...girdi, idempotency: anahtar });
    const baska = await createLink(deps(store), {
      url: "https://example.org",
      code: "diger",
      idempotency: { scope: "/v2/links", key: anahtar.key },
    });
    expect(baska.ok).toBe(true);
    expect(store.rows).toHaveLength(2);
  });

  it("süresi dolan anahtar yok sayılır; aynı anahtar yeni istek olur", async () => {
    const store = fakeStore();
    await createLink(deps(store), { ...girdi, idempotency: anahtar });
    const sonra = new Date(AN.getTime() + IDEMPOTENCY_TTL_MS + 1);
    const yeni = await createLink(
      { ...deps(store, undefined, sonra), newId: () => "id-2" },
      { url: "https://example.org", code: "yeni", idempotency: anahtar },
    );
    expect(yeni.ok && yeni.value.id).toBe("id-2");
    expect(store.rows).toHaveLength(2);
    expect(store.keys).toHaveLength(1);
    expect(store.keys[0]?.link.id).toBe("id-2");
  });

  it("süre dolmadan hemen önce anahtar hâlâ canlıdır", async () => {
    const store = fakeStore();
    await createLink(deps(store), { ...girdi, idempotency: anahtar });
    const sinir = new Date(AN.getTime() + IDEMPOTENCY_TTL_MS - 1);
    const tekrar = await createLink(deps(store, undefined, sinir), {
      ...girdi,
      idempotency: anahtar,
    });
    expect(tekrar.ok && tekrar.value.id).toBe("id-1");
  });

  it("bozuk anahtar store'a dokunmadan invalid_idempotency_key döner", async () => {
    const store = fakeStore();
    const sonuc = await createLink(deps(store), {
      ...girdi,
      idempotency: { scope: "/v1/links", key: "boşluk var" },
    });
    expect(sonuc).toEqual(err("invalid_idempotency_key"));
    expect(store.rows).toHaveLength(0);
  });

  it("doğrulama hatasında anahtar kaydedilmez; düzeltilmiş istek aynı anahtarla geçer", async () => {
    const store = fakeStore();
    const kotu = await createLink(deps(store), { url: "ftp://x", idempotency: anahtar });
    expect(kotu).toEqual(err("invalid_url"));
    expect(store.keys).toHaveLength(0);
    const iyi = await createLink(deps(store), { ...girdi, idempotency: anahtar });
    expect(iyi.ok).toBe(true);
  });

  it("kod çakışırsa code_taken döner ve anahtar kaydedilmez", async () => {
    const store = fakeStore();
    await createLink(deps(store), girdi);
    const sonuc = await createLink(deps(store), {
      url: "https://example.org",
      code: "benim",
      idempotency: anahtar,
    });
    expect(sonuc).toEqual(err("code_taken"));
    expect(store.keys).toHaveLength(0);
  });

  it("üretilen kod 3 denemede çakışırsa code_taken döner ve anahtar kaydedilmez", async () => {
    const store = fakeStore();
    await createLink(deps(store), { url: "https://example.com" });
    const sonuc = await createLink(deps(store), {
      url: "https://example.org",
      idempotency: anahtar,
    });
    expect(sonuc).toEqual(err("code_taken"));
    expect(store.keys).toHaveLength(0);
  });

  describe("eşzamanlı yarış (arama anahtarı görmedi, ekleme reddedildi)", () => {
    // İlk arama boş döner; ekleme sırasında başka istek anahtarı yazmıştır.
    function yarisStore(yarisKazanan: StoredIdempotency): LinkStore {
      let arama = 0;
      return {
        async insert() {
          return err("code_taken");
        },
        async list() {
          return [];
        },
        async findIdempotency() {
          return arama++ === 0 ? undefined : yarisKazanan;
        },
      };
    }
    const kazanan = (fingerprint: string): StoredIdempotency => ({
      scope: anahtar.scope,
      key: anahtar.key,
      fingerprint,
      expiresAt: "2026-01-03T03:04:05.000Z",
      link: link(7),
    });

    it("aynı gövde: kazananın kaydı döner", async () => {
      const fp = await fingerprintOf(girdi.url, girdi.code);
      const sonuc = await createLink(deps(yarisStore(kazanan(fp))), {
        ...girdi,
        idempotency: anahtar,
      });
      expect(sonuc).toEqual(ok(link(7)));
    });

    it("farklı gövde: idempotency_conflict döner", async () => {
      const sonuc = await createLink(deps(yarisStore(kazanan("baska"))), {
        ...girdi,
        idempotency: anahtar,
      });
      expect(sonuc).toEqual(err("idempotency_conflict"));
    });

    it("üretilen kodla yarış kaybedilirse yeniden denemeden kazananı döner", async () => {
      const fp = await fingerprintOf(girdi.url, undefined);
      const sonuc = await createLink(deps(yarisStore(kazanan(fp))), {
        url: girdi.url,
        idempotency: anahtar,
      });
      expect(sonuc).toEqual(ok(link(7)));
    });
  });
});

describe("imleç", () => {
  const imlec: Cursor = { createdAt: "2026-01-02T03:04:05.000Z", id: "id-1" };

  it("opak base64url üretir ve geri çözer", () => {
    expect(encodeCursor(imlec)).toBe("WyIyMDI2LTAxLTAyVDAzOjA0OjA1LjAwMFoiLCJpZC0xIl0");
    expect(decodeCursor(encodeCursor(imlec))).toEqual(ok(imlec));
  });

  it.each([
    ["boş", ""],
    ["base64url dışı karakter", "abc+/="],
    ["çok uzun", "A".repeat(513)],
    ["base64 değil", "A"],
    ["JSON değil", Buffer.from("merhaba").toString("base64url")],
    ["geçersiz UTF-8", Buffer.from([0xff, 0xfe, 0xfd]).toString("base64url")],
    ["dizi değil", b64url({ a: 1 })],
    ["yanlış uzunluk", b64url(["2026-01-02T03:04:05.000Z"])],
    ["tarih değil", b64url(["dün", "id-1"])],
    ["tarih sonu fazlalık", b64url(["2026-01-02T03:04:05.000Zx", "id-1"])],
    ["kimlik sayı", b64url(["2026-01-02T03:04:05.000Z", 1])],
    ["kimlik boş", b64url(["2026-01-02T03:04:05.000Z", ""])],
    ["kimlik çok uzun", b64url(["2026-01-02T03:04:05.000Z", "x".repeat(65)])],
  ])("bozuk imleci reddeder: %s", (_ad, ham) => {
    expect(decodeCursor(ham)).toEqual(err("invalid_cursor"));
  });

  it("64 karakterlik kimliği kabul eder", () => {
    expect(decodeCursor(b64url(["2026-01-02T03:04:05Z", "x".repeat(64)])).ok).toBe(true);
  });
});

describe("toPage", () => {
  const kayitlar = [link(3), link(2), link(1)];

  it("fazla kayıt yoksa imleç null", () => {
    expect(toPage(kayitlar, 3)).toEqual({ items: kayitlar, nextCursor: null });
    expect(toPage([], 3)).toEqual({ items: [], nextCursor: null });
  });

  it("limitten fazla kayıt varsa sonuncu kayıttan imleç üretir ve fazlayı atar", () => {
    const sayfa = toPage(kayitlar, 2);
    expect(sayfa.items).toEqual([link(3), link(2)]);
    expect(decodeCursor(sayfa.nextCursor ?? "")).toEqual(
      ok({ createdAt: link(2).createdAt, id: link(2).id }),
    );
  });
});

describe("parseIdempotencyKey", () => {
  it("1-255 yazdırılabilir ASCII karakteri kabul eder", () => {
    expect(parseIdempotencyKey("7c9e6679-7425")).toEqual(ok("7c9e6679-7425"));
    expect(parseIdempotencyKey("a")).toEqual(ok("a"));
    expect(parseIdempotencyKey("k".repeat(255)).ok).toBe(true);
  });

  it.each(["", "k".repeat(256), "boşluk var", "ü-anahtar", "satır\nsonu"])(
    "reddeder: %j",
    (girdi) => {
      expect(parseIdempotencyKey(girdi)).toEqual(err("invalid_idempotency_key"));
    },
  );
});

describe("fingerprintOf", () => {
  it("SHA-256 ile belirleyicidir; url ve kod farkı parmak izini değiştirir", async () => {
    expect(await fingerprintOf("https://a.io", undefined)).toBe(
      "1828a2acd559d506e204b52ae65171a5efb91aac4d83a43d44bc2847f65e430d",
    );
    expect(await fingerprintOf("https://a.io", "abc")).toBe(
      "c368afd760215006666b5c73744d4cec29a024d5ce73c80c6425c14132afb05b",
    );
    expect(await fingerprintOf("https://a.io", "")).not.toBe(
      await fingerprintOf("https://a.io", undefined),
    );
  });
});

describe("idempotencyExpiry / replayOf", () => {
  it("süre şu an + 24 saattir", () => {
    expect(IDEMPOTENCY_TTL_MS).toBe(86_400_000);
    expect(idempotencyExpiry(AN)).toBe("2026-01-03T03:04:05.000Z");
  });

  it("aynı parmak izinde ilk kaydı, farklıysa çakışmayı döner", () => {
    const kayit: StoredIdempotency = {
      scope: "/v1/links",
      key: "k",
      fingerprint: "f1",
      expiresAt: "2026-01-03T00:00:00.000Z",
      link: link(1),
    };
    expect(replayOf(kayit, "f1")).toEqual(ok(link(1)));
    expect(replayOf(kayit, "f2")).toEqual(err("idempotency_conflict"));
  });
});

describe("listLinks", () => {
  it("limit + 1 kayıt ister ve fazlasını sayfaya almaz", async () => {
    const store = fakeStore();
    await createLink(deps(store), { url: "https://a.io", code: "aaa" });
    await createLink(deps(store), { url: "https://b.io", code: "bbb" });
    const sonuc = await listLinks(deps(store), 1);
    expect(sonuc.ok && sonuc.value.items).toHaveLength(1);
    expect(sonuc.ok && sonuc.value.nextCursor).not.toBeNull();
  });

  it("imleci izleyerek tüm kayıtları sırayla, tekrarsız verir", async () => {
    const store = fakeStore();
    for (const n of [1, 2, 3, 4, 5]) await store.insert(link(n));
    const gorulen: string[] = [];
    let imlec: string | undefined;
    let sayfa = 0;
    do {
      const sonuc = await listLinks(deps(store), 2, imlec);
      if (!sonuc.ok) throw new Error("beklenmeyen hata");
      gorulen.push(...sonuc.value.items.map((l) => l.id));
      imlec = sonuc.value.nextCursor ?? undefined;
      sayfa++;
    } while (imlec !== undefined && sayfa < 10);
    expect(gorulen).toEqual(["id-05", "id-04", "id-03", "id-02", "id-01"]);
    expect(sayfa).toBe(3);
  });

  it("aynı created_at'te id ile sıralar ve sayfa sınırında kayıt kaybetmez", async () => {
    const store = fakeStore();
    const ayniAn = "2026-01-01T00:00:00.000Z";
    for (const id of ["a", "b", "c"]) {
      await store.insert({ id, code: `kod-${id}`, url: "https://a.io/", createdAt: ayniAn });
    }
    const ilk = await listLinks(deps(store), 2);
    if (!ilk.ok) throw new Error("beklenmeyen hata");
    expect(ilk.value.items.map((l) => l.id)).toEqual(["c", "b"]);
    const ikinci = await listLinks(deps(store), 2, ilk.value.nextCursor ?? undefined);
    expect(ikinci.ok && ikinci.value.items.map((l) => l.id)).toEqual(["a"]);
    expect(ikinci.ok && ikinci.value.nextCursor).toBeNull();
  });

  it("bozuk imleçte invalid_cursor döner", async () => {
    expect(await listLinks(deps(fakeStore()), 10, "bozuk!")).toEqual(err("invalid_cursor"));
  });
});
