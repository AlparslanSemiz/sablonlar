import { type ChangeEvent, useId, useState } from "react";
import { t } from "../../../shared/i18n.ts";
import type { Task, YedekHatasi } from "../core.ts";
import { exportUseCase, importUseCase, type TaskDeps } from "../use-cases.ts";

export const YEDEK_DOSYA_ADI = "yedek.json";

interface Props {
  deps: TaskDeps;
  onImported: (tasks: Task[]) => void;
  /** Testte değiştirilebilir; öntanımlı olarak tarayıcıda dosya indirir. */
  indir?: (dosyaAdi: string, metin: string) => void;
}

type Durum = { tur: "ok"; count: number } | { tur: "hata"; hata: YedekHatasi } | null;

function tarayiciIndir(dosyaAdi: string, metin: string): void {
  const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
  const baglanti = document.createElement("a");
  baglanti.href = url;
  baglanti.download = dosyaAdi;
  baglanti.click();
  URL.revokeObjectURL(url);
}

export function YedekPaneli({ deps, onImported, indir = tarayiciIndir }: Props) {
  const inputId = useId();
  const [durum, setDurum] = useState<Durum>(null);

  async function handleExport() {
    indir(YEDEK_DOSYA_ADI, await exportUseCase(deps));
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) return;
    const sonuc = await importUseCase(deps, await file.text());
    if (!sonuc.ok) return setDurum({ tur: "hata", hata: sonuc.error });
    onImported(sonuc.value);
    setDurum({ tur: "ok", count: sonuc.value.length });
  }

  return (
    <section aria-labelledby={`${inputId}-baslik`} className="flex flex-col gap-2">
      <h2 id={`${inputId}-baslik`} className="text-lg font-semibold">
        {t("backup.title")}
      </h2>
      <div>
        <button
          type="button"
          onClick={handleExport}
          className="rounded border border-slate-400 px-3 py-1"
        >
          {t("backup.export")}
        </button>
      </div>
      <label htmlFor={inputId} className="text-sm font-medium">
        {t("backup.import.label")}
      </label>
      <input id={inputId} type="file" accept="application/json,.json" onChange={handleImport} />
      <p className="text-sm text-slate-600">{t("backup.import.hint")}</p>
      {durum?.tur === "ok" && <p role="status">{t("backup.import.ok", { count: durum.count })}</p>}
      {durum?.tur === "hata" && (
        <p role="alert" className="text-sm text-red-700">
          {t(`backup.error.${durum.hata}`)}
        </p>
      )}
    </section>
  );
}
