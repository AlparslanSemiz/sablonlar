import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { tablolariBosalt, istemci as yeniIstemci } from "../../../test/istemci";
import app from "../../index";

const istemci = (ip?: string) => yeniIstemci(app, ip);

// Kenar testi: oturum açmış kullanıcının notları; başka kullanıcının notu görünmez ve silinemez.
async function girisliIstemci(eposta: string) {
  const i = istemci();
  await i.gonder("/kayit", { eposta, parola: "dogru-parola-123" });
  return i;
}

beforeEach(tablolariBosalt);

describe("/notlar", () => {
  it("oturumsuz istek giriş sayfasına yönlenir", async () => {
    const i = istemci();
    for (const res of [await i.iste("/notlar"), await i.gonder("/notlar", { metin: "x" })]) {
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/giris");
    }
  });

  it("not ekler (PRG) ve listeler", async () => {
    const i = await girisliIstemci("ali@ornek.example");
    const res = await i.gonder("/notlar", { metin: "  süt al  " });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/notlar");
    const html = await (await i.iste("/notlar")).text();
    expect(html).toContain("süt al");
  });

  it("boş not 422 ve hata mesajı verir", async () => {
    const i = await girisliIstemci("ali@ornek.example");
    const res = await i.gonder("/notlar", { metin: "   " });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain("Not boş olamaz.");
  });

  it("başkasının notu görünmez ve silinemez; sahibi siler", async () => {
    const ali = await girisliIstemci("ali@ornek.example");
    await ali.gonder("/notlar", { metin: "gizli not" });
    const satir = await env.DB.prepare("SELECT id FROM notlar").first<{ id: string }>();
    const id = satir?.id ?? "";
    const ayse = await girisliIstemci("ayse@ornek.example");
    expect(await (await ayse.iste("/notlar")).text()).not.toContain("gizli not");
    expect((await ayse.gonder(`/notlar/${id}/sil`, {})).status).toBe(404);
    expect((await ali.gonder("/notlar/bozuk-kimlik/sil", {})).status).toBe(404);
    expect((await ali.gonder(`/notlar/${id}/sil`, {})).status).toBe(303);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM notlar").first<{ n: number }>();
    expect(n?.n).toBe(0);
  });
});
