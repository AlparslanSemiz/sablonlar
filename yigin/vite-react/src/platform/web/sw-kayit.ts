import type { GuncellemeDurumu, GuncellemePortu } from "../../features/tasks/portlar.ts";
import { type SurumBilgisi, SurumBilgisiSchema } from "../../shared/surum.ts";

/** Service worker yalnız üretim derlemesinde, http(s) üzerinde kaydolur: `build:tek` (file://) ve geliştirmede yok. */
export function swKayitGerekli(): boolean {
  return (
    import.meta.env.PROD &&
    import.meta.env.MODE !== "tek" &&
    "serviceWorker" in navigator &&
    /^https?:$/.test(window.location.protocol)
  );
}

type Dinleyici = (durum: GuncellemeDurumu) => void;

/**
 * Service worker'ı kaydeder ve güncelleme yaşam döngüsünü porta çevirir: yeni worker kurulup
 * bekleyince "hazir" duyurulur; `uygula` bekleyen worker'ı etkinleştirir ve sayfa yenilenir.
 * Yeni worker kendiliğinden devralmaz (skipWaiting yalnız kullanıcı onayıyla, public/sw.js).
 */
export function swGuncelleme(
  kapsayici: ServiceWorkerContainer,
  yol: string,
  yenile: () => void,
): GuncellemePortu {
  const dinleyiciler = new Set<Dinleyici>();
  let bekleyen: ServiceWorker | null = null;

  const duyur = (durum: GuncellemeDurumu) => {
    for (const dinleyici of dinleyiciler) dinleyici(durum);
  };
  const hazirsa = (kayit: ServiceWorkerRegistration) => {
    // İlk kurulumda (denetleyen worker yok) bildirim gösterilmez.
    if (kayit.waiting === null || kapsayici.controller === null) return;
    bekleyen = kayit.waiting;
    duyur({ tur: "hazir" });
  };
  const izle = (kayit: ServiceWorkerRegistration) => {
    hazirsa(kayit);
    kayit.addEventListener("updatefound", () => {
      const yeni = kayit.installing;
      yeni?.addEventListener("statechange", () => {
        if (yeni.state === "installed") hazirsa(kayit);
      });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void kayit.update().catch(() => undefined);
    });
  };

  let yenilendi = false;
  kapsayici.addEventListener("controllerchange", () => {
    if (bekleyen === null || yenilendi) return;
    yenilendi = true;
    yenile();
  });
  kapsayici
    .register(yol)
    .then(izle)
    .catch(() => undefined);

  return {
    abone(dinleyici) {
      dinleyiciler.add(dinleyici);
      if (bekleyen !== null) dinleyici({ tur: "hazir" });
      return () => void dinleyiciler.delete(dinleyici);
    },
    async uygula() {
      if (bekleyen === null) return yenile();
      bekleyen.postMessage({ tur: "ATLA" });
    },
  };
}

/** Kayıt gerekmeyen ortamlarda (geliştirme, tek dosya) hiç güncelleme bildirmeyen port. */
export const GUNCELLEME_YOK: GuncellemePortu = {
  abone: () => () => undefined,
  uygula: async () => undefined,
};

/** `surum.json`: her zaman ağdan (önbellek ve service worker atlanır). Ağ yoksa ya da bozuksa null. */
export async function surumBilgisiGetir(
  getir: typeof fetch,
  adres: string,
): Promise<SurumBilgisi | null> {
  try {
    const yanit = await getir(adres, { cache: "no-store" });
    if (!yanit.ok) return null;
    const sonuc = SurumBilgisiSchema.safeParse(await yanit.json());
    return sonuc.success ? sonuc.data : null;
  } catch {
    return null;
  }
}
