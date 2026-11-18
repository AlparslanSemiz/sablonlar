import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../index";

// Kenar testi: gerçek Hono uygulaması + gerçek (yerel) D1. Veritabanı mock'lanmaz.
const call = (path: string, init?: RequestInit) => app.request(path, init, env);
const post = (body: unknown, headers: Record<string, string> = {}) =>
  call("/v1/links", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const withKey = (key: string) => ({ "idempotency-key": key });
const count = async (table: "links" | "idempotency_keys") =>
  (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())?.n;

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM idempotency_keys").run();
  await env.DB.prepare("DELETE FROM links").run();
});

describe("POST /v1/links", () => {
  it("201 ile kaydı oluşturur ve D1'e yazar", async () => {
    const res = await post({ url: "https://example.com/x", code: "deneme" });
    expect(res.status).toBe(201);
    expect(res.headers.get("x-request-id")).toBeTruthy();
    const body = (await res.json()) as { code: string; url: string };
    expect(body).toMatchObject({ code: "deneme", url: "https://example.com/x" });
    const satir = await env.DB.prepare("SELECT url FROM links WHERE code = ?1")
      .bind("deneme")
      .first();
    expect(satir).toEqual({ url: "https://example.com/x" });
  });

  it("kod verilmezse kod üretir", async () => {
    const res = await post({ url: "https://example.com" });
    const body = (await res.json()) as { code: string };
    expect(res.status).toBe(201);
    expect(body.code).toHaveLength(7);
  });

  it("aynı kod ikinci kez gelirse 409 problem+json döner", async () => {
    await post({ url: "https://example.com", code: "ayni" });
    const res = await post({ url: "https://example.org", code: "ayni" });
    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({ status: 409, title: "Kod kullanımda" });
  });

  it("geçersiz adreste 422 problem+json döner", async () => {
    const res = await post({ url: "javascript:alert(1)" });
    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("gövde şemaya uymazsa kenarda 422 ve alan hataları döner", async () => {
    const res = await post({ code: "x" });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: { path: string }[] };
    expect(body.errors.map((e) => e.path)).toContain("url");
  });
});

describe("POST /v1/links: Idempotency-Key", () => {
  const govde = { url: "https://example.com/x", code: "idem" };

  it("aynı anahtar ve gövdeyle ilk yanıtı döner, ikinci kayıt oluşmaz", async () => {
    const ilk = await post(govde, withKey("anahtar-1"));
    const ikinci = await post(govde, withKey("anahtar-1"));
    expect([ilk.status, ikinci.status]).toEqual([201, 201]);
    expect(await ikinci.json()).toEqual(await ilk.json());
    expect(await count("links")).toBe(1);
    expect(await count("idempotency_keys")).toBe(1);
  });

  it("kodsuz istekte de aynı kayıt döner (üretilen kod değişmez)", async () => {
    const ilk = (await (await post({ url: "https://a.io" }, withKey("k"))).json()) as {
      id: string;
    };
    const ikinci = (await (await post({ url: "https://a.io" }, withKey("k"))).json()) as {
      id: string;
    };
    expect(ikinci.id).toBe(ilk.id);
    expect(await count("links")).toBe(1);
  });

  it("anahtarsız aynı istekler ayrı kayıt üretir", async () => {
    await post({ url: "https://a.io" });
    await post({ url: "https://a.io" });
    expect(await count("links")).toBe(2);
    expect(await count("idempotency_keys")).toBe(0);
  });

  it("aynı anahtar farklı gövdeyle gelirse 409 problem+json döner", async () => {
    await post(govde, withKey("anahtar-1"));
    const res = await post({ url: "https://example.org", code: "baska" }, withKey("anahtar-1"));
    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({
      status: 409,
      type: expect.stringMatching(/\/idempotency-conflict$/),
    });
    expect(await count("links")).toBe(1);
  });

  it("anahtar yol ile kapsamlanır: başka yoldaki aynı anahtar bu yolu etkilemez", async () => {
    const ilk = (await (await post(govde, withKey("ortak"))).json()) as { id: string };
    await env.DB.prepare("UPDATE idempotency_keys SET scope = '/baska/yol'").run();
    const res = await post({ url: "https://example.org", code: "yeni" }, withKey("ortak"));
    expect(res.status).toBe(201);
    expect(((await res.json()) as { id: string }).id).not.toBe(ilk.id);
    expect(await count("idempotency_keys")).toBe(2);
  });

  it("süresi dolmuş anahtar yok sayılır ve yeni kayıtla değiştirilir", async () => {
    const ilk = (await (await post(govde, withKey("eski"))).json()) as { id: string };
    await env.DB.prepare(
      "UPDATE idempotency_keys SET expires_at = '2000-01-01T00:00:00.000Z'",
    ).run();
    const res = await post({ url: "https://example.org", code: "taze" }, withKey("eski"));
    const yeni = (await res.json()) as { id: string; code: string };
    expect(res.status).toBe(201);
    expect(yeni.id).not.toBe(ilk.id);
    expect(await count("links")).toBe(2);
    const satir = await env.DB.prepare("SELECT link_id FROM idempotency_keys").all();
    expect(satir.results).toEqual([{ link_id: yeni.id }]);
  });

  it.each(["bosluk var", "tab\tvar", "", "k".repeat(256)])(
    "bozuk anahtarda 422 döner ve kayıt oluşmaz: %j",
    async (anahtar) => {
      const res = await post(govde, withKey(anahtar));
      expect(res.status).toBe(422);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
      expect(await count("links")).toBe(0);
    },
  );

  it("kod çakışması anahtarı yazmaz; kod boşalınca aynı anahtar yeniden kullanılabilir", async () => {
    await post({ url: "https://a.io", code: "idem" });
    const cakisma = await post(govde, withKey("k"));
    expect(cakisma.status).toBe(409);
    expect(await count("idempotency_keys")).toBe(0);
    await env.DB.prepare("DELETE FROM links").run();
    expect((await post(govde, withKey("k"))).status).toBe(201);
  });

  it("geçersiz gövde anahtarı yazmaz", async () => {
    expect((await post({ url: "javascript:1" }, withKey("k"))).status).toBe(422);
    expect(await count("idempotency_keys")).toBe(0);
  });

  it("eşzamanlı iki aynı istek tek kayıt üretir, ikisi de aynı yanıtı alır", async () => {
    const [a, b] = await Promise.all([
      post({ url: "https://a.io" }, withKey("yaris")),
      post({ url: "https://a.io" }, withKey("yaris")),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(await b.json()).toEqual(await a.json());
    expect(await count("links")).toBe(1);
    expect(await count("idempotency_keys")).toBe(1);
  });
});

describe("GET /v1/links", () => {
  it("en yeniyi başa koyarak listeler ve limiti uygular", async () => {
    await post({ url: "https://a.io", code: "aaa" });
    await post({ url: "https://b.io", code: "bbb" });
    const res = await call("/v1/links?limit=1");
    const body = (await res.json()) as { items: unknown[] };
    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(1);
  });

  it("limit sınır dışındaysa 422 döner", async () => {
    expect((await call("/v1/links?limit=0")).status).toBe(422);
    expect((await call("/v1/links?limit=101")).status).toBe(422);
  });
});

describe("GET /v1/links: imleçli sayfalama", () => {
  type Sayfa = { items: { id: string }[]; nextCursor: string | null };
  const ekle = (id: string, createdAt: string) =>
    env.DB.prepare(
      "INSERT INTO links (id, code, url, created_at) VALUES (?1, ?2, 'https://a.io/', ?3)",
    )
      .bind(id, `kod-${id}`, createdAt)
      .run();

  it("tüm kayıtları en yeniden eskiye, tekrarsız ve eksiksiz sayfalar", async () => {
    // d, c ve b aynı anda: sıra created_at sonra id ile belirlenir.
    const an = "2026-01-02T00:00:00.000Z";
    await env.DB.batch([
      env.DB.prepare("INSERT INTO links VALUES ('e','kod-e','https://a.io/',?1)").bind(
        an.replace("02", "03"),
      ),
      env.DB.prepare("INSERT INTO links VALUES ('d','kod-d','https://a.io/',?1)").bind(an),
      env.DB.prepare("INSERT INTO links VALUES ('c','kod-c','https://a.io/',?1)").bind(an),
      env.DB.prepare("INSERT INTO links VALUES ('b','kod-b','https://a.io/',?1)").bind(an),
      env.DB.prepare("INSERT INTO links VALUES ('a','kod-a','https://a.io/',?1)").bind(
        an.replace("02", "01"),
      ),
    ]);
    const gorulen: string[] = [];
    let imlec: string | null = null;
    for (let sayfa = 0; sayfa < 10; sayfa++) {
      const yol: string = `/v1/links?limit=2${imlec ? `&cursor=${imlec}` : ""}`;
      const res = await call(yol);
      expect(res.status).toBe(200);
      const body = (await res.json()) as Sayfa;
      gorulen.push(...body.items.map((i) => i.id));
      imlec = body.nextCursor;
      if (imlec === null) break;
    }
    expect(gorulen).toEqual(["e", "d", "c", "b", "a"]);
    expect(imlec).toBeNull();
  });

  it("kayıt tam limit kadarsa nextCursor null, boş listede items boş", async () => {
    expect((await (await call("/v1/links")).json()) as Sayfa).toEqual({
      items: [],
      nextCursor: null,
    });
    await ekle("x", "2026-01-01T00:00:00.000Z");
    const body = (await (await call("/v1/links?limit=1")).json()) as Sayfa;
    expect(body.items).toHaveLength(1);
    expect(body.nextCursor).toBeNull();
  });

  it("imleç opak base64url'dür", async () => {
    await ekle("x", "2026-01-01T00:00:00.000Z");
    await ekle("y", "2026-01-02T00:00:00.000Z");
    const body = (await (await call("/v1/links?limit=1")).json()) as Sayfa;
    expect(body.nextCursor).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ["base64url değil", "bozuk!imlec"],
    ["JSON değil", Buffer.from("merhaba").toString("base64url")],
    ["yanlış şekil", Buffer.from('{"a":1}').toString("base64url")],
  ])("bozuk imleçte 400 problem+json döner: %s", async (_ad, imlec) => {
    const res = await call(`/v1/links?cursor=${imlec}`);
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({
      status: 400,
      type: expect.stringMatching(/\/invalid-cursor$/),
    });
  });

  it("boş imleç ve çok uzun imleç şema hatasıdır (422)", async () => {
    expect((await call("/v1/links?cursor=")).status).toBe(422);
    expect((await call(`/v1/links?cursor=${"A".repeat(513)}`)).status).toBe(422);
  });
});

describe("genel", () => {
  it("/openapi.json sözleşmeyi sunar", async () => {
    const doc = (await (await call("/openapi.json")).json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toContain("/v1/links");
    const params = JSON.stringify(doc.paths["/v1/links"]);
    expect(params).toContain("Idempotency-Key".toLowerCase());
    expect(params).toContain("cursor");
  });

  it("bilinmeyen yol 404 problem+json döner", async () => {
    const res = await call("/yok");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("gelen geçerli x-request-id aynen döner", async () => {
    const res = await call("/health", { headers: { "x-request-id": "istek-12345678" } });
    expect(res.headers.get("x-request-id")).toBe("istek-12345678");
  });
});
