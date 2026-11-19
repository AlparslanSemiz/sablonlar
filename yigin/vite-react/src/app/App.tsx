import { useId, useState } from "react";
import { TasksPage } from "../features/tasks/components/TasksPage.tsx";
import { YEDEK_DOSYA_ADI } from "../features/tasks/components/YedekPaneli.tsx";
import { TaskFilterSchema } from "../features/tasks/core.ts";
import { exportUseCase } from "../features/tasks/use-cases.ts";
import { t } from "../shared/i18n.ts";
import { readParam } from "../shared/url-params.ts";
import type { Platform } from "./compose.ts";
import { GuncellemeBildirimi } from "./GuncellemeBildirimi.tsx";

interface EylemProps {
  etiket: string;
  sonuc: string | null;
  onClick: () => Promise<void>;
}

function Eylem({ etiket, sonuc, onClick }: EylemProps) {
  return (
    <div className="flex flex-col gap-1">
      <div>
        <button
          type="button"
          onClick={onClick}
          className="rounded border border-slate-400 px-3 py-1"
        >
          {etiket}
        </button>
      </div>
      <p aria-live="polite" className="text-sm text-slate-600">
        {sonuc}
      </p>
    </div>
  );
}

/** Platform portlarını kullanıcıya açar: kalıcı depolama, dosyaya yedek, bildirim. */
function PlatformPaneli({ platform }: { platform: Platform }) {
  const baslik = useId();
  const [kalici, setKalici] = useState<string | null>(null);
  const [dosya, setDosya] = useState<string | null>(null);
  const [bildirim, setBildirim] = useState<string | null>(null);

  async function kaliciYap() {
    const verildi = await platform.kalici.kaliciIste();
    setKalici(t(verildi ? "platform.kalici.verildi" : "platform.kalici.verilmedi"));
  }

  async function dosyayaKaydet() {
    const metin = await exportUseCase(platform.deps);
    setDosya(t(`platform.dosya.${await platform.dosya.kaydet(YEDEK_DOSYA_ADI, metin)}`));
  }

  async function bildirimAc() {
    const izin = await platform.bildirim.izinIste();
    if (izin === "verildi")
      await platform.bildirim.goster(t("app.title"), t("platform.bildirim.hazir"));
    setBildirim(t(`platform.bildirim.${izin}`));
  }

  return (
    <section aria-labelledby={baslik} className="mt-6 flex flex-col gap-2">
      <h2 id={baslik} className="text-lg font-semibold">
        {t("platform.title")}
      </h2>
      <Eylem etiket={t("platform.kalici")} sonuc={kalici} onClick={kaliciYap} />
      <Eylem etiket={t("platform.dosya")} sonuc={dosya} onClick={dosyayaKaydet} />
      <Eylem etiket={t("platform.bildirim")} sonuc={bildirim} onClick={bildirimAc} />
    </section>
  );
}

export function App({ platform }: { platform: Platform }) {
  const filter = readParam(window.location.search, "filter", TaskFilterSchema) ?? "all";
  return (
    <main className="mx-auto max-w-xl p-6">
      <GuncellemeBildirimi
        guncelleme={platform.guncelleme}
        mevcutSurum={platform.surum}
        surumBilgisi={platform.surumBilgisi}
      />
      <h1 className="mb-4 text-2xl font-semibold">{t("app.title")}</h1>
      <TasksPage deps={platform.deps} filter={filter} />
      <PlatformPaneli platform={platform} />
    </main>
  );
}
