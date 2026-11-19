import type { Durum, SonCalisma, ZamanliStore } from "./core";

type SonRow = { cron: string; zamanlandi: string; durum: Durum };

// Anahtar yoksa eklenir; `hata` ya da takılmış `calisiyor` ise yeniden alınır; başka durumda
// (tamam, ya da başka çalışma tutuyor) hiçbir şey değişmez ve changes = 0 döner.
const TALEP_ET = `INSERT INTO zamanli_isler (anahtar, cron, zamanlandi, durum, basladi)
  VALUES (?1, ?2, ?3, 'calisiyor', ?4)
  ON CONFLICT(anahtar) DO UPDATE SET durum = 'calisiyor', basladi = ?4, bitti = NULL
  WHERE durum = 'hata' OR (durum = 'calisiyor' AND basladi < ?5)`;

const ISARETLE = "UPDATE zamanli_isler SET durum = ?2, bitti = ?3 WHERE anahtar = ?1";

const SON_CALISMA = `SELECT cron, zamanlandi, durum FROM zamanli_isler
  ORDER BY basladi DESC, anahtar DESC LIMIT 1`;

const TEMIZLE = `DELETE FROM zamanli_isler WHERE anahtar IN (
  SELECT anahtar FROM zamanli_isler WHERE basladi < ?1 ORDER BY basladi LIMIT ?2)`;

// Adaptör: SQL yalnız burada. Satır dışarı sızmaz, düz değer döner.
export function createD1ZamanliStore(db: D1Database): ZamanliStore {
  return {
    async talepEt(t) {
      const sonuc = await db
        .prepare(TALEP_ET)
        .bind(t.anahtar, t.cron, t.zamanlandi, t.basladi, t.takilmaSiniri)
        .run();
      return sonuc.meta.changes > 0;
    },

    async isaretle(anahtar, durum, bitti) {
      await db.prepare(ISARETLE).bind(anahtar, durum, bitti).run();
    },

    async sonCalisma(): Promise<SonCalisma | undefined> {
      const satir = await db.prepare(SON_CALISMA).first<SonRow>();
      return satir === null ? undefined : satir;
    },

    async temizle(oncesi, limit) {
      const sonuc = await db.prepare(TEMIZLE).bind(oncesi, limit).run();
      return sonuc.meta.changes;
    },
  };
}
