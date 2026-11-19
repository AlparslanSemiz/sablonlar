import { err, ok, type Result } from "../../shared/result";
import {
  type Bildirici,
  type BildirimHatasi,
  butceBitti,
  durumMetni,
  isAnahtari,
  isBul,
  MAKS_PARTI,
  type Olay,
  PARTI_BOYUTU,
  saklamaSiniri,
  sohbetIzinli,
  takilmaSiniri,
  telegramKomutu,
  type ZamanliStore,
} from "./core";

// Bağımlılıklar düz nesne olarak gelir; test sahtesini, canlı adaptörleri index.ts verir.
export type ZamanliDeps = { store: ZamanliStore; bildirici: Bildirici; now: () => Date };

export type ZamanliHata = "bilinmeyen_cron" | BildirimHatasi;
export type CalismaSonucu = "tamam" | "atlandi";

/**
 * Bir cron tetiğini işler. Aynı cron + aynı planlı an ikinci kez gelirse (Cloudflare yeniden
 * teslim ederse) iş tekrarlanmaz. Bildirim başarısızsa kayıt `hata` olur ve aynı tetik yeniden
 * gelirse iş yeniden denenir.
 */
export async function calistir(
  deps: ZamanliDeps,
  olay: Olay,
): Promise<Result<CalismaSonucu, ZamanliHata>> {
  const is = isBul(olay.cron);
  if (is === undefined) return err("bilinmeyen_cron");
  const basladi = deps.now();
  const anahtar = isAnahtari(olay.cron, olay.scheduledTime);
  const alindi = await deps.store.talepEt({
    anahtar,
    cron: olay.cron,
    zamanlandi: new Date(olay.scheduledTime).toISOString(),
    basladi: basladi.toISOString(),
    takilmaSiniri: takilmaSiniri(basladi),
  });
  if (!alindi) return ok("atlandi");

  const gonderim = await deps.bildirici.gonder(is.mesaj);
  await deps.store.isaretle(anahtar, gonderim.ok ? "tamam" : "hata", deps.now().toISOString());
  await temizle(deps, basladi);
  return gonderim.ok ? ok("tamam") : gonderim;
}

// Eski kayıtlar parti parti silinir: parti sayısı ve geçen süre sınırlıdır (CPU/alt istek bütçesi).
async function temizle(deps: ZamanliDeps, basladi: Date): Promise<void> {
  const sinir = saklamaSiniri(basladi);
  for (let parti = 0; parti < MAKS_PARTI; parti++) {
    if (butceBitti(basladi.getTime(), deps.now().getTime())) return;
    const silinen = await deps.store.temizle(sinir, PARTI_BOYUTU);
    if (silinen < PARTI_BOYUTU) return;
  }
}

export type TelegramGuncelleme = { sohbetId: string; metin: string };
export type TelegramSonucu = "yanitlandi" | "yoksayildi";

/** Telegram'dan gelen komut: yalnız izinli sohbetin `/durum` komutu yanıtlanır. */
export async function telegramGuncellemesi(
  deps: ZamanliDeps,
  guncelleme: TelegramGuncelleme,
  izinliSohbet: string | undefined,
): Promise<Result<TelegramSonucu, BildirimHatasi>> {
  if (!sohbetIzinli(guncelleme.sohbetId, izinliSohbet)) return ok("yoksayildi");
  if (telegramKomutu(guncelleme.metin) !== "durum") return ok("yoksayildi");
  const yanit = await deps.bildirici.gonder(durumMetni(await deps.store.sonCalisma()));
  return yanit.ok ? ok("yanitlandi") : yanit;
}
