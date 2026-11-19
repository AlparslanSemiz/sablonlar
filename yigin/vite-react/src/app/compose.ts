import { version } from "../../package.json";
import type { TaskStore } from "../features/tasks/core.ts";
import { createLocalStorageTaskStore, STORAGE_KEY } from "../features/tasks/local-storage-store.ts";
import type {
  BildirimPortu,
  DosyaPortu,
  GuncellemePortu,
  KaliciDepoPortu,
} from "../features/tasks/portlar.ts";
import type { TaskDeps } from "../features/tasks/use-cases.ts";
import { tarayiciBildirimPortu } from "../platform/web/bildirim.ts";
import { tarayiciDosyaPortu } from "../platform/web/dosya.ts";
import { createIndexedDbTaskStore, createKaliciDepo } from "../platform/web/indexeddb-depo.ts";
import {
  GUNCELLEME_YOK,
  surumBilgisiGetir,
  swGuncelleme,
  swKayitGerekli,
} from "../platform/web/sw-kayit.ts";
import { newId } from "../shared/ids.ts";
import type { SurumBilgisi } from "../shared/surum.ts";

/** Arayüzün ihtiyaç duyduğu her şey; hangi adaptörün seçildiği yalnız bu dosyada bilinir. */
export interface Platform {
  ortam: "web" | "tauri";
  deps: TaskDeps;
  dosya: DosyaPortu;
  bildirim: BildirimPortu;
  kalici: KaliciDepoPortu;
  guncelleme: GuncellemePortu;
  /** Çalışan uygulama sürümü (package.json). */
  surum: string;
  /** Yayınlanmış `surum.json` (min_version kontrolü); ağ yoksa ya da bu ortamda yoksa null. */
  surumBilgisi: () => Promise<SurumBilgisi | null>;
}

// Tauri adaptörleri yalnız `masaustu` üretiminde bulunur (src/platform/tauri/). Dosya yoksa glob
// boş döner; böylece web üretiminde bu dosya Tauri'ye bağımlı olmadan derlenir.
interface TauriDepoModulu {
  createTauriTaskStore: (simdi: () => number) => TaskStore;
}
interface TauriGuncelleyiciModulu {
  createTauriGuncelleme: () => GuncellemePortu;
}
const tauriDepolari = import.meta.glob<TauriDepoModulu>("../platform/tauri/depo.ts");
const tauriGuncelleyiciler = import.meta.glob<TauriGuncelleyiciModulu>(
  "../platform/tauri/guncelleyici.ts",
);

const tauriIcinde = (): boolean => "__TAURI_INTERNALS__" in window;
const ortakPortlar = () => ({ dosya: tarayiciDosyaPortu(), bildirim: tarayiciBildirimPortu() });
const bosSurumBilgisi = async (): Promise<SurumBilgisi | null> => null;

async function tauriPlatformu(): Promise<Platform | null> {
  const depo = Object.values(tauriDepolari)[0];
  const guncelleyici = Object.values(tauriGuncelleyiciler)[0];
  if (depo === undefined || guncelleyici === undefined) return null;
  const store = (await depo()).createTauriTaskStore(Date.now);
  return {
    ...ortakPortlar(),
    ortam: "tauri",
    deps: { store, newId, now: Date.now },
    kalici: { kaliciIste: async () => true },
    guncelleme: (await guncelleyici()).createTauriGuncelleme(),
    surum: version,
    surumBilgisi: bosSurumBilgisi,
  };
}

/**
 * Web deposu: öntanımlı localStorage. IndexedDB için derlemede `VITE_WEB_DEPO=indexeddb`
 * (ilk açılışta localStorage verisi kopyalanır, silinmez; docs/adr/0009).
 */
function webDeposu(): TaskStore {
  const yerel = createLocalStorageTaskStore(localStorage, Date.now);
  if (import.meta.env.VITE_WEB_DEPO !== "indexeddb") return yerel;
  return createIndexedDbTaskStore(indexedDB, STORAGE_KEY, Date.now, yerel);
}

function webPlatformu(): Platform {
  const cevrimici = swKayitGerekli();
  return {
    ...ortakPortlar(),
    ortam: "web",
    deps: { store: webDeposu(), newId, now: Date.now },
    kalici: createKaliciDepo(navigator.storage),
    guncelleme: cevrimici
      ? swGuncelleme(navigator.serviceWorker, "./sw.js", () => window.location.reload())
      : GUNCELLEME_YOK,
    surum: version,
    surumBilgisi: cevrimici ? () => surumBilgisiGetir(fetch, "./surum.json") : bosSurumBilgisi,
  };
}

/** Bağlama noktası (kural 8): adaptörler yalnız burada çekirdeğe bağlanır. */
export async function composePlatform(): Promise<Platform> {
  const tauri = tauriIcinde() ? await tauriPlatformu() : null;
  return tauri ?? webPlatformu();
}
