import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { tablolariBosalt, istemci as yeniIstemci } from "../../../test/istemci";
import app from "../../index";
import { createWebCryptoKripto } from "./kripto-webcrypto";

const istemci = (ip?: string) => yeniIstemci(app, ip);

// Kenar testi: gerçek uygulama + gerçek (yerel) D1 + gerçek WebCrypto. Mock yok.
const PAROLA = "dogru-parola-123";
const kayit = (i: ReturnType<typeof istemci>, eposta = "ali@ornek.example", parola = PAROLA) =>
  i.gonder("/kayit", { eposta, parola });

beforeEach(tablolariBosalt);

describe("kayıt", () => {
  it("hesabı açar, oturum çerezi verir ve 303 ile ana sayfaya yönlendirir", async () => {
    const i = istemci();
    const res = await kayit(i, " Ali@Ornek.Example ");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/");
    const cerez = res.headers.get("set-cookie") ?? "";
    expect(cerez).toMatch(/^oturum=[A-Za-z0-9_-]{43};/);
    expect(cerez).toContain("HttpOnly");
    expect(cerez).toContain("SameSite=Lax");
    const satir = await env.DB.prepare("SELECT eposta, parola_ozeti FROM kullanicilar").first<{
      eposta: string;
      parola_ozeti: string;
    }>();
    expect(satir?.eposta).toBe("ali@ornek.example");
    expect(satir?.parola_ozeti).toMatch(/^pbkdf2-sha256\$1000\$/);
    expect(satir?.parola_ozeti).not.toContain(PAROLA);
    const ana = await (await i.iste("/")).text();
    expect(ana).toContain("ali@ornek.example");
  });

  it("veritabanı belirtecin kendisini değil SHA-256 özetini tutar", async () => {
    const i = istemci();
    await kayit(i);
    const belirtec = i.cerez().split("=")[1];
    const satir = await env.DB.prepare("SELECT id FROM oturumlar").first<{ id: string }>();
    expect(satir?.id).toMatch(/^[0-9a-f]{64}$/);
    expect(satir?.id).not.toBe(belirtec);
  });

  it("geçersiz girdide 422 ve hata listesiyle formu yeniden çizer", async () => {
    const res = await kayit(istemci(), "gecersiz", "kisa");
    expect(res.status).toBe(422);
    const html = await res.text();
    expect(html).toContain('role="alert"');
    expect(html).toContain("Geçerli bir e-posta");
    expect(html).toContain("en az 10 karakter");
    expect(html).toContain('value="gecersiz"');
  });

  it("aynı e-posta ikinci kez kayıt olamaz", async () => {
    await kayit(istemci());
    const res = await kayit(istemci(), "ALI@ornek.example");
    expect(res.status).toBe(422);
    expect(await res.text()).toContain("kayıt olunamadı");
  });

  it("e-postadaki HTML kaçışlanır", async () => {
    const res = await kayit(istemci(), '<script>x</script>"@a.example', "kisa");
    const html = await res.text();
    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("hız sınırı", () => {
  // Sayaç dakikalık penceredir; pencere koşu ortasında yenilenebilir: en geç 21. denemede 429 gelmeli.
  it("aynı adresten dakikada 10'dan fazla giriş denemesi 429 alır", async () => {
    const durumlar: number[] = [];
    for (let n = 0; n < 25; n++) {
      const i = istemci("203.0.113.9");
      durumlar.push((await i.gonder("/giris", { eposta: "a@b.example", parola: "x" })).status);
    }
    expect(new Set(durumlar)).toEqual(new Set([422, 429]));
    const ilk = durumlar.indexOf(429);
    expect(ilk).toBeGreaterThanOrEqual(10);
    expect(ilk).toBeLessThanOrEqual(20);
  });
});

describe("giriş ve çıkış", () => {
  it("doğru parolayla oturum açar; çıkış oturumu siler", async () => {
    await kayit(istemci());
    const i = istemci();
    const res = await i.gonder("/giris", { eposta: "ali@ornek.example", parola: PAROLA });
    expect(res.status).toBe(303);
    expect(i.cerez()).toMatch(/^oturum=/);
    const say = async () =>
      (await env.DB.prepare("SELECT COUNT(*) AS n FROM oturumlar").first<{ n: number }>())?.n;
    expect(await say()).toBe(2);
    const cikis = await i.gonder("/cikis", {});
    expect(cikis.status).toBe(303);
    expect(i.cerez()).toBe("");
    expect(await say()).toBe(1);
  });

  it("yanlış parola ve bilinmeyen e-posta aynı genel mesajı alır", async () => {
    await kayit(istemci());
    for (const alanlar of [
      { eposta: "ali@ornek.example", parola: "yanlis-parola-1" },
      { eposta: "yok@ornek.example", parola: PAROLA },
    ]) {
      const res = await istemci().gonder("/giris", alanlar);
      expect(res.status).toBe(422);
      expect(await res.text()).toContain("E-posta ya da parola hatalı.");
    }
  });

  it("düşük tekrarlı eski özet girişte yeni tekrar sayısıyla yeniden üretilir", async () => {
    await kayit(istemci());
    const eski = await createWebCryptoKripto().parolaOzetle(PAROLA, 500);
    await env.DB.prepare("UPDATE kullanicilar SET parola_ozeti = ?1").bind(eski).run();
    const res = await istemci().gonder("/giris", { eposta: "ali@ornek.example", parola: PAROLA });
    expect(res.status).toBe(303);
    const s = await env.DB.prepare("SELECT parola_ozeti AS p FROM kullanicilar").first<{
      p: string;
    }>();
    expect(s?.p).toMatch(/^pbkdf2-sha256\$1000\$/);
  });

  it("süresi dolmuş oturum reddedilir, kaydı ve çerezi silinir", async () => {
    const i = istemci();
    await kayit(i);
    await env.DB.prepare("UPDATE oturumlar SET son_kullanma = 1").run();
    const res = await i.iste("/");
    expect(await res.text()).not.toContain("ali@ornek.example");
    expect(i.cerez()).toBe("");
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM oturumlar").first<{ n: number }>();
    expect(n?.n).toBe(0);
  });

  it("ömrünün yarısı geçen oturum uzatılır ve çerez yenilenir", async () => {
    const i = istemci();
    await kayit(i);
    const yakin = Date.now() + 86_400_000;
    await env.DB.prepare("UPDATE oturumlar SET son_kullanma = ?1").bind(yakin).run();
    const res = await i.iste("/");
    expect(res.headers.get("set-cookie")).toMatch(/^oturum=/);
    const s = await env.DB.prepare("SELECT son_kullanma AS s FROM oturumlar").first<{
      s: number;
    }>();
    expect(s?.s).toBeGreaterThan(yakin);
  });

  it("uydurma belirteç anonim kalır", async () => {
    const i = istemci();
    const res = await i.iste("/", { headers: { cookie: "oturum=uydurma" } });
    expect(await res.text()).toContain("giriş yap");
  });
});
