import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import type { GuncellemeDurumu, GuncellemePortu } from "../../features/tasks/portlar.ts";

/** `@tauri-apps/plugin-updater` `check()` sonucunun kullandığımız yüzü. */
export interface BulunanGuncelleme {
  version: string;
  downloadAndInstall(): Promise<void>;
}

export interface GuncelleyiciBagimliliklari {
  kontrol: () => Promise<BulunanGuncelleme | null>;
  yenidenBaslat: () => Promise<void>;
}

const varsayilan: GuncelleyiciBagimliliklari = { kontrol: check, yenidenBaslat: relaunch };

/**
 * Resmî `tauri-plugin-updater` üstünde güncelleme portu. Açılışta bir kez kontrol edilir (imza ve
 * uç nokta doğrulamasını eklenti yapar: src-tauri/tauri.conf.json); hata sessizce "yok" sayılır,
 * uygulama güncellemeye bağlı çalışır. `uygula`: indir, kur, yeniden başlat.
 */
export function createTauriGuncelleme(
  bagimlilik: GuncelleyiciBagimliliklari = varsayilan,
): GuncellemePortu {
  let bulunan: BulunanGuncelleme | null = null;
  let kontrolu: Promise<GuncellemeDurumu> | null = null;

  const kontrolEt = (): Promise<GuncellemeDurumu> => {
    kontrolu ??= bagimlilik
      .kontrol()
      .then((sonuc): GuncellemeDurumu => {
        bulunan = sonuc;
        return sonuc === null ? { tur: "yok" } : { tur: "hazir", surum: sonuc.version };
      })
      .catch((): GuncellemeDurumu => ({ tur: "yok" }));
    return kontrolu;
  };

  return {
    abone(dinleyici) {
      let aktif = true;
      void kontrolEt().then((durum) => {
        if (aktif) dinleyici(durum);
      });
      return () => {
        aktif = false;
      };
    },
    async uygula() {
      if (bulunan === null) return;
      await bulunan.downloadAndInstall();
      await bagimlilik.yenidenBaslat();
    },
  };
}
