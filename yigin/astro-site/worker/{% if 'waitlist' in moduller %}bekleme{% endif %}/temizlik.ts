// Onaysız kayıtların süreli temizliği: scheduled (cron) tetikler. Süre core.ts'deki ONAY_SURESI_MS'dir.
// Cron'lar wrangler.jsonc `triggers.crons`; Workers'ta hesap başına en çok 5 cron tetikleyicisi vardır.
import type { Env } from "../env";
import { type BeklemeDeposu, ONAY_SURESI_MS } from "./core";
import { d1Depo } from "./d1-depo";

/** `simdi` (ms) anında süresi dolmuş onaysız kayıtları siler; silinen sayısını döndürür. */
export function temizle(depo: BeklemeDeposu, simdi: number): Promise<number> {
  return depo.onaysizlariSil(simdi - ONAY_SURESI_MS);
}

/** scheduled işleyicisinin gövdesi: D1 bağlaması yoksa (modül yapılandırılmamış) hiçbir şey yapmaz. */
export async function temizlikCalistir(env: Env, simdi: number): Promise<number> {
  return env.DB === undefined ? 0 : temizle(d1Depo(env.DB), simdi);
}
