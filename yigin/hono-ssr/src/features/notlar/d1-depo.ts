import type { Not, NotDeposu } from "./core";

type NotSatiri = { id: string; sahip_id: string; metin: string; olusturma: string };

// Adaptör: SQL yalnız burada; her sorgu sahip kimliğiyle sınırlıdır (başkasının notu görünmez).
export function createD1NotDeposu(db: D1Database): NotDeposu {
  return {
    async ekle(n) {
      await db
        .prepare("INSERT INTO notlar (id, sahip_id, metin, olusturma) VALUES (?1, ?2, ?3, ?4)")
        .bind(n.id, n.sahipId, n.metin, n.olusturma)
        .run();
    },
    async listele(sahipId, sinir) {
      const { results } = await db
        .prepare(
          `SELECT id, sahip_id, metin, olusturma FROM notlar WHERE sahip_id = ?1
           ORDER BY olusturma DESC, id DESC LIMIT ?2`,
        )
        .bind(sahipId, sinir)
        .all<NotSatiri>();
      return results.map(notaCevir);
    },
    async sil(id, sahipId) {
      const sonuc = await db
        .prepare("DELETE FROM notlar WHERE id = ?1 AND sahip_id = ?2")
        .bind(id, sahipId)
        .run();
      return sonuc.meta.changes === 1;
    },
  };
}

function notaCevir(s: NotSatiri): Not {
  return { id: s.id, sahipId: s.sahip_id, metin: s.metin, olusturma: s.olusturma };
}
