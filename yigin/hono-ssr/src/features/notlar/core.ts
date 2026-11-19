import type { Politika } from "../../shared/authorize";
import { err, ok, type Result } from "../../shared/result";

// Örnek özellik çekirdeği: kullanıcının kendi notları. Çerçeve ve D1 bilmez (kural 1).
export type Not = {
  readonly id: string;
  readonly sahipId: string;
  readonly metin: string;
  readonly olusturma: string;
};

// Port: kalıcı depo (adaptör: d1-depo.ts). Silme yalnız sahibin kendi notunda etkilidir.
export interface NotDeposu {
  ekle(not: Not): Promise<void>;
  listele(sahipId: string, sinir: number): Promise<Not[]>;
  sil(id: string, sahipId: string): Promise<boolean>;
}

export const METIN_MAKS = 500;
export const LISTE_SINIRI = 50;

// Yetki politikası tek yerde (src/shared/authorize.ts uygular; varsayılan red).
export const POLITIKA: Politika = { "notlar:oku": ["uye"], "notlar:yaz": ["uye"] };

export function metinAyristir(ham: string): Result<string, string> {
  const metin = ham.trim();
  if (metin.length === 0) return err("Not boş olamaz.");
  if (metin.length > METIN_MAKS) return err(`Not en çok ${METIN_MAKS} karakter olabilir.`);
  return ok(metin);
}
