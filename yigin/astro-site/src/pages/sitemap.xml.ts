// sitemap.xml (derleme zamanında): sayfa ve blog dosyalarından türer; lastmod git geçmişinden gelir.
// CI=true iken sığ klon/git yokluğu derlemeyi kırar (lib/git-tarih.ts); yerelde lastmod yazılmaz.
import type { APIRoute } from "astro";
import { ciMi, gercekGit, sonDegisiklikGunu, tarihceKullanilabilir } from "../lib/git-tarih";
import { kok, site } from "../lib/site";
import { haritaGirdileri, sitemapXml, urlKayitlari } from "../lib/sitemap";

export const GET: APIRoute = () => {
  const git = gercekGit();
  const tarihce = tarihceKullanilabilir({ git, ci: ciMi(process.env) });
  const girdiler = haritaGirdileri({
    sayfalar: Object.keys(import.meta.glob("./*/*.astro")),
    blog: Object.keys(import.meta.glob("../content/blog/*/*.md")),
    diller: site.diller,
  });
  const kayitlar = urlKayitlari(girdiler, {
    kok,
    anaDil: site.anaDil,
    lastmod: (yollar) => (tarihce ? sonDegisiklikGunu(git, yollar) : undefined),
  });
  return new Response(sitemapXml(kayitlar), {
    headers: { "content-type": "application/xml; charset=utf-8" },
  });
};
