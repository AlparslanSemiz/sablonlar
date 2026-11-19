import { type Context, Hono } from "hono";
import { z } from "zod";
import type { AppEnv, OturumBilgisi } from "../../platform/app-env";
import { authorize } from "../../shared/authorize";
import { AppError } from "../../shared/errors";
import { POLITIKA } from "./core";
import { NotlarSayfasi } from "./sayfalar";
import { type NotDeps, notEkle, notlariListele, notSil } from "./use-cases";

export type NotDepsAl = (c: Context<AppEnv>) => NotDeps;

// Kenarda şema (kural 5).
const EkleSemasi = z.object({ metin: z.string().max(5000).default("") });
const IdSemasi = z.string().regex(/^[0-9a-f-]{36}$/);

// Oturum yoksa giriş sayfasına; varsa yetki (varsayılan red) tek merkezden denetlenir.
function yetkili(c: Context<AppEnv>, eylem: string): OturumBilgisi | Response {
  const oturum = c.var.oturum;
  if (oturum === undefined) return c.redirect("/giris", 303);
  if (!authorize(oturum.kimlik, eylem, POLITIKA).ok) throw new AppError(403, "Yetkin yok");
  return oturum;
}

export function createNotlarRouter(depsAl: NotDepsAl) {
  const r = new Hono<AppEnv>();
  r.get("/", async (c) => {
    const o = yetkili(c, "notlar:oku");
    if (o instanceof Response) return o;
    const notlar = await notlariListele(depsAl(c), o.kimlik.id);
    return c.html(<NotlarSayfasi eposta={o.eposta} notlar={notlar} />);
  });
  r.post("/", async (c) => {
    const o = yetkili(c, "notlar:yaz");
    if (o instanceof Response) return o;
    const form = EkleSemasi.safeParse(await c.req.parseBody());
    if (!form.success) throw new AppError(400, "Geçersiz form");
    const deps = depsAl(c);
    const sonuc = await notEkle(deps, o.kimlik.id, form.data.metin);
    if (sonuc.ok) return c.redirect("/notlar", 303);
    const notlar = await notlariListele(deps, o.kimlik.id);
    c.status(422);
    return c.html(<NotlarSayfasi eposta={o.eposta} notlar={notlar} hatalar={[sonuc.error]} />);
  });
  r.post("/:id/sil", async (c) => {
    const o = yetkili(c, "notlar:yaz");
    if (o instanceof Response) return o;
    const id = IdSemasi.safeParse(c.req.param("id"));
    if (!(id.success && (await notSil(depsAl(c), o.kimlik.id, id.data)))) {
      throw new AppError(404, "Not bulunamadı");
    }
    return c.redirect("/notlar", 303);
  });
  return r;
}
