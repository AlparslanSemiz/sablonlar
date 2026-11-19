import type { ButceDeposu, Kullanim } from "./core";

// Atomik rezervasyon: satır yoksa eklenir, varsa YALNIZ tavan aşılmayacaksa güncellenir
// (DO UPDATE ... WHERE). Koşul sağlanmazsa changes = 0 ve hiçbir şey ayrılmaz; eşzamanlı iki
// istek tavanı birlikte aşamaz (D1 yazıları sıralıdır).
const REZERVE = `INSERT INTO llm_kullanim (gun, istek, token) VALUES (?1, 1, ?2)
  ON CONFLICT(gun) DO UPDATE SET istek = istek + 1, token = token + ?2
  WHERE istek < ?3 AND token + ?2 <= ?4`;

const DUZELT = "UPDATE llm_kullanim SET token = MAX(0, token + ?2) WHERE gun = ?1";
const OKU = "SELECT istek, token FROM llm_kullanim WHERE gun = ?1";

// Adaptör: SQL yalnız burada.
export function createD1Butce(db: D1Database): ButceDeposu {
  return {
    async rezerve(gun, tahmin, tavan) {
      const sonuc = await db
        .prepare(REZERVE)
        .bind(gun, tahmin, tavan.gunlukIstek, tavan.gunlukToken)
        .run();
      return sonuc.meta.changes > 0;
    },

    async duzelt(gun, tokenFark) {
      await db.prepare(DUZELT).bind(gun, tokenFark).run();
    },

    async oku(gun): Promise<Kullanim> {
      const satir = await db.prepare(OKU).bind(gun).first<Kullanim>();
      return satir ?? { istek: 0, token: 0 };
    },
  };
}
