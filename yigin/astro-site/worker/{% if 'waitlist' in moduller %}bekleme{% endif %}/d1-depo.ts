// BeklemeDeposu'nun D1 gerçeklemesi (G/Ç). Veritabanı AB jurisdiction'ında oluşturulur (wrangler.jsonc).
// Şema: migrations/0001_create_bekleme.sql. Hiçbir sorgu kullanıcı girdisini SQL'e birleştirmez (bind).
import { dilSec } from "../core/iletisim";
import type { BeklemeDeposu, Kayit } from "./core";

interface DilSatiri {
  dil: string;
}

export function d1Depo(db: D1Database): BeklemeDeposu {
  const dilDondur = (satir: DilSatiri | null) =>
    satir === null ? undefined : dilSec(satir.dil, "en");
  return {
    async ekle(k: Kayit) {
      const sonuc = await db
        .prepare(
          "INSERT INTO bekleme (eposta, dil, durum, onay_belirteci, cikis_belirteci, olusturma) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(eposta) DO NOTHING",
        )
        .bind(k.eposta, k.dil, k.durum, k.onayBelirteci, k.cikisBelirteci, k.olusturma)
        .run();
      return sonuc.meta.changes > 0;
    },
    async onayla(belirtec) {
      const satir = await db
        .prepare("UPDATE bekleme SET durum = 'onayli' WHERE onay_belirteci = ? RETURNING dil")
        .bind(belirtec)
        .first<DilSatiri>();
      return dilDondur(satir);
    },
    async sil(belirtec) {
      const satir = await db
        .prepare("DELETE FROM bekleme WHERE cikis_belirteci = ? RETURNING dil")
        .bind(belirtec)
        .first<DilSatiri>();
      return dilDondur(satir);
    },
    async onaysizlariSil(sinir) {
      const sonuc = await db
        .prepare("DELETE FROM bekleme WHERE durum = 'onay-bekliyor' AND olusturma < ?")
        .bind(sinir)
        .run();
      return sonuc.meta.changes;
    },
  };
}
