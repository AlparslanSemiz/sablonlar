import { env } from "cloudflare:workers";

// Kenar testleri için küçük tarayıcı benzeri istemci: gerçek uygulama + gerçek (yerel) D1.
// Uygulama parametredir (test/ src/'i import etmez: klasörler arası döngü yok). Çerezi saklar ve geri gönderir; form gönderiminde tarayıcı gibi Origin başlığı ekler.
// Her istemci ayrı bir IP adresinden gelir: yerel hız sınırı bağlaması (GIRIS_SINIRI) gerçektir.
const KOKEN = "http://localhost";
let sayac = 0;

type Uygulama = {
  request(yol: string, init: RequestInit, e: typeof env): Response | Promise<Response>;
};

export function istemci(app: Uygulama, ip = `198.51.100.${(sayac++ % 250) + 1}`) {
  let cerez = "";
  const iste = async (yol: string, init: RequestInit = {}) => {
    const basliklar = new Headers(init.headers);
    if (cerez) basliklar.set("cookie", cerez);
    basliklar.set("cf-connecting-ip", ip);
    const res = await app.request(`${KOKEN}${yol}`, { ...init, headers: basliklar }, env);
    const yeni = res.headers.get("set-cookie");
    if (yeni) cerez = yeni.split(";")[0]?.endsWith("=") ? "" : (yeni.split(";")[0] ?? "");
    return res;
  };
  const gonder = (yol: string, alanlar: Record<string, string>, origin = KOKEN) =>
    iste(yol, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin },
      body: new URLSearchParams(alanlar).toString(),
    });
  return { iste, gonder, cerez: () => cerez };
}

export async function tablolariBosalt() {
  for (const t of ["notlar", "oturumlar", "kullanicilar"])
    await env.DB.prepare(`DELETE FROM ${t}`).run();
}
