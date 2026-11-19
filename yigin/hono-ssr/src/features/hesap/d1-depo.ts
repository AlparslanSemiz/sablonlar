import { err, ok } from "../../shared/result";
import type { HesapDeposu, Kullanici } from "./core";

type KullaniciSatiri = { id: string; eposta: string; parola_ozeti: string; olusturma: string };
type OturumSatiri = { id: string; kullanici_id: string; son_kullanma: number; eposta: string };

// Adaptör: SQL yalnız burada. Satır nesneleri dışarı sızmaz, düz çekirdek tipleri döner.
export function createD1HesapDeposu(db: D1Database): HesapDeposu {
  return {
    async kullaniciEkle(k) {
      const sonuc = await db
        .prepare(
          `INSERT INTO kullanicilar (id, eposta, parola_ozeti, olusturma) VALUES (?1, ?2, ?3, ?4)
           ON CONFLICT(eposta) DO NOTHING`,
        )
        .bind(k.id, k.eposta, k.parolaOzeti, k.olusturma)
        .run();
      return sonuc.meta.changes === 1 ? ok(undefined) : err("eposta-kullanimda");
    },
    async kullaniciBul(eposta) {
      const satir = await db
        .prepare("SELECT id, eposta, parola_ozeti, olusturma FROM kullanicilar WHERE eposta = ?1")
        .bind(eposta)
        .first<KullaniciSatiri>();
      return satir ? kullaniciya(satir) : undefined;
    },
    async parolaGuncelle(kullaniciId, parolaOzeti) {
      await db
        .prepare("UPDATE kullanicilar SET parola_ozeti = ?2 WHERE id = ?1")
        .bind(kullaniciId, parolaOzeti)
        .run();
    },
    async oturumEkle(o) {
      await db
        .prepare("INSERT INTO oturumlar (id, kullanici_id, son_kullanma) VALUES (?1, ?2, ?3)")
        .bind(o.id, o.kullaniciId, o.sonKullanma)
        .run();
    },
    async oturumBul(id) {
      const satir = await db
        .prepare(
          `SELECT o.id, o.kullanici_id, o.son_kullanma, k.eposta
           FROM oturumlar o JOIN kullanicilar k ON k.id = o.kullanici_id WHERE o.id = ?1`,
        )
        .bind(id)
        .first<OturumSatiri>();
      if (!satir) return undefined;
      const oturum = {
        id: satir.id,
        kullaniciId: satir.kullanici_id,
        sonKullanma: satir.son_kullanma,
      };
      return { oturum, eposta: satir.eposta };
    },
    async oturumUzat(id, sonKullanma) {
      await db
        .prepare("UPDATE oturumlar SET son_kullanma = ?2 WHERE id = ?1")
        .bind(id, sonKullanma)
        .run();
    },
    async oturumSil(id) {
      await db.prepare("DELETE FROM oturumlar WHERE id = ?1").bind(id).run();
    },
  };
}

function kullaniciya(s: KullaniciSatiri): Kullanici {
  return { id: s.id, eposta: s.eposta, parolaOzeti: s.parola_ozeti, olusturma: s.olusturma };
}
