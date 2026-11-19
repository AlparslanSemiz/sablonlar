import { type Context, Hono, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import type { AppEnv } from "../../platform/app-env";
import { hizSiniri } from "../../platform/hiz-siniri";
import { AppError } from "../../shared/errors";
import { GirisSayfasi, KayitSayfasi } from "./sayfalar";
import {
  cikisYap,
  type Giris,
  girisYap,
  type HesapDeps,
  kayitOl,
  oturumDogrula,
} from "./use-cases";

export type HesapDepsAl = (c: Context<AppEnv>) => HesapDeps;

// Kenarda şema (kural 5): form alanları düz metin ve sınırlı uzunlukta olmalı.
const FormSemasi = z.object({
  eposta: z.string().max(320).default(""),
  parola: z.string().max(1024).default(""),
});

// https'te `__Host-` önekli, Secure çerez (alt alan ezemez); yerelde (http) önek ve Secure yok.
function cerez(c: Context<AppEnv>) {
  const guvenli = new URL(c.req.url).protocol === "https:";
  return { ad: guvenli ? "__Host-oturum" : "oturum", guvenli };
}

function cerezYaz(c: Context<AppEnv>, belirtec: string, sonKullanma: number) {
  const { ad, guvenli } = cerez(c);
  setCookie(c, ad, belirtec, {
    httpOnly: true,
    secure: guvenli,
    sameSite: "Lax",
    path: "/",
    expires: new Date(sonKullanma),
  });
}

function cerezSil(c: Context<AppEnv>) {
  const { ad, guvenli } = cerez(c);
  deleteCookie(c, ad, { path: "/", secure: guvenli });
}

async function formOku(c: Context<AppEnv>): Promise<Giris> {
  const sonuc = FormSemasi.safeParse(await c.req.parseBody());
  if (!sonuc.success) throw new AppError(400, "Geçersiz form");
  return sonuc.data;
}

// Her istekte: çerez varsa oturum doğrulanır ve c.var.oturum doldurulur; geçersizse çerez silinir.
export function oturumAraKatmani(depsAl: HesapDepsAl): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const { ad } = cerez(c);
    const belirtec = getCookie(c, ad);
    if (belirtec) {
      const sonuc = await oturumDogrula(depsAl(c), belirtec);
      if (sonuc === undefined) cerezSil(c);
      else {
        c.set("oturum", { kimlik: sonuc.kimlik, eposta: sonuc.eposta });
        if (sonuc.yeniSonKullanma) cerezYaz(c, belirtec, sonuc.yeniSonKullanma);
      }
    }
    await next();
  };
}

// Giriş, kayıt, çıkış. Başarıda 303 ile ana sayfaya (PRG); hatada form 422 ile yeniden çizilir.
export function createHesapRouter(depsAl: HesapDepsAl) {
  const r = new Hono<AppEnv>();
  const sinir = hizSiniri("GIRIS_SINIRI");
  r.get("/giris", (c) => c.html(<GirisSayfasi />));
  r.get("/kayit", (c) => c.html(<KayitSayfasi />));
  r.post("/giris", sinir, async (c) => {
    const form = await formOku(c);
    const sonuc = await girisYap(depsAl(c), form);
    if (!sonuc.ok) {
      c.status(422);
      return c.html(<GirisSayfasi hatalar={[sonuc.error]} eposta={form.eposta} />);
    }
    cerezYaz(c, sonuc.value.belirtec, sonuc.value.sonKullanma);
    return c.redirect("/", 303);
  });
  r.post("/kayit", sinir, async (c) => {
    const form = await formOku(c);
    const sonuc = await kayitOl(depsAl(c), form);
    if (!sonuc.ok) {
      c.status(422);
      return c.html(<KayitSayfasi hatalar={sonuc.error} eposta={form.eposta} />);
    }
    cerezYaz(c, sonuc.value.belirtec, sonuc.value.sonKullanma);
    return c.redirect("/", 303);
  });
  r.post("/cikis", async (c) => {
    const { ad } = cerez(c);
    const belirtec = getCookie(c, ad);
    if (belirtec) await cikisYap(depsAl(c), belirtec);
    cerezSil(c);
    return c.redirect("/", 303);
  });
  return r;
}
