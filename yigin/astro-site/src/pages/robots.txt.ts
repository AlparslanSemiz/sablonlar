// robots.txt: her şeye izin verir (noindex sayfaların etiketi görülebilsin diye engellenmez) ve sitemap'i bildirir.
import type { APIRoute } from "astro";
import { kok } from "../lib/site";

export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${kok}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
