import { invoke } from "@tauri-apps/api/core";
import type { TaskStore } from "../../features/tasks/core.ts";
import { type HamDepo, taskStoreOlustur } from "../../features/tasks/portlar.ts";

/** Tauri komutu çağırıcısı; testte `@tauri-apps/api/mocks` ya da sahte işlev verilir. */
export type Cagir = <T>(komut: string, argumanlar?: Record<string, unknown>) => Promise<T>;

/** Depo anahtarı (Rust tarafında dosya adı olur: yalnız harf, rakam, nokta, tire, alt çizgi). */
export const TAURI_DEPO_ANAHTARI = "uygulama.gorevler.v1";

function hamDepo(cagir: Cagir): HamDepo {
  return {
    oku: (anahtar) => cagir<string | null>("depo_oku", { anahtar }),
    yaz: (anahtar, metin) => cagir<void>("depo_yaz", { anahtar, metin }),
    sil: (anahtar) => cagir<void>("depo_sil", { anahtar }),
  };
}

/**
 * Masaüstü deposu: uygulama veri klasöründe dosya (Rust `depo_*` komutları, src-tauri/src/lib.rs).
 * Biçim web ile aynıdır (yedek.ts), bozuk veri karantinaya alınır; yedek dosyası iki ortamda uyumludur.
 */
export function createTauriTaskStore(
  simdi: () => number,
  cagir: Cagir = invoke,
  anahtar: string = TAURI_DEPO_ANAHTARI,
): TaskStore {
  return taskStoreOlustur(hamDepo(cagir), anahtar, simdi);
}
