import { useEffect, useState } from "react";
import type { GuncellemePortu } from "../features/tasks/portlar.ts";
import { t } from "../shared/i18n.ts";
import { guncellemeZorunlu, type SurumBilgisi } from "../shared/surum.ts";

interface Props {
  guncelleme: GuncellemePortu;
  /** Çalışan uygulamanın sürümü. */
  mevcutSurum: string;
  /** Yayınlanmış surum.json; null ise min_version kontrolü yapılmaz. */
  surumBilgisi: () => Promise<SurumBilgisi | null>;
}

/**
 * Yeni sürüm hazırsa bildirir (status); çalışan sürüm min_version'dan eskiyse uyarır (alert).
 * Her iki durumda da tek eylem: güncelle (service worker ya da Tauri updater devralır).
 */
export function GuncellemeBildirimi({ guncelleme, mevcutSurum, surumBilgisi }: Props) {
  const [hazir, setHazir] = useState(false);
  const [zorunlu, setZorunlu] = useState(false);

  useEffect(() => guncelleme.abone((durum) => setHazir(durum.tur === "hazir")), [guncelleme]);

  useEffect(() => {
    let vazgecildi = false;
    surumBilgisi()
      .then((bilgi) => {
        if (!vazgecildi && bilgi !== null)
          setZorunlu(guncellemeZorunlu(mevcutSurum, bilgi.min_version));
      })
      .catch(() => undefined);
    return () => {
      vazgecildi = true;
    };
  }, [surumBilgisi, mevcutSurum]);

  if (!hazir && !zorunlu) return null;
  return (
    <div
      role={zorunlu ? "alert" : "status"}
      className="mb-4 flex items-center justify-between gap-2 rounded border border-amber-600 p-2 text-sm"
    >
      <p>{t(zorunlu ? "guncelleme.zorunlu" : "guncelleme.hazir")}</p>
      <button
        type="button"
        onClick={() => void guncelleme.uygula()}
        className="rounded border border-slate-400 px-3 py-1"
      >
        {t("guncelleme.uygula")}
      </button>
    </div>
  );
}
