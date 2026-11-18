import { z } from "zod";
import { err, ok, type Result } from "../../shared/result.ts";
import { type Task, TaskListSchema, type YedekHatasi } from "./core.ts";

/** Depo ve dışa aktarma dosyası aynı biçimi kullanır: `{ surum, gorevler }`. */
export const YEDEK_SURUMU = 2;

const ZarfSchema = z.looseObject({ surum: z.number().int().min(1) });
const GuncelSchema = z.object({ surum: z.literal(YEDEK_SURUMU), gorevler: TaskListSchema });

type Veri = Record<string, unknown>;
/** `goclar[n]`: n. sürüm veriyi n+1. sürüme çevirir. Hata fırlatabilir; atomik içe aktarma bunu yakalar. */
export type Goclar = Readonly<Record<number, (veri: Veri) => Veri>>;

const GOCLER: Goclar = {
  // v1: görevler `tasks` alanındaydı.
  1: (veri) => ({ gorevler: veri.tasks }),
};

export function yedegiYaz(tasks: readonly Task[]): string {
  return JSON.stringify({ surum: YEDEK_SURUMU, gorevler: tasks });
}

function jsonOku(metin: string): Result<unknown, YedekHatasi> {
  try {
    return ok(JSON.parse(metin));
  } catch {
    return err("bozuk-json");
  }
}

function gocUygula(baslangic: Veri, surum: number, goclar: Goclar): Result<Veri, YedekHatasi> {
  let veri = baslangic;
  for (let s = surum; s < YEDEK_SURUMU; s++) {
    const adim = goclar[s];
    if (adim === undefined) return err("goc-hatasi");
    try {
      veri = { ...adim(veri), surum: s + 1 };
    } catch {
      return err("goc-hatasi");
    }
  }
  return ok(veri);
}

/** Saf ve atomik: yalnız sonuç döndürür; hata olursa çağıran eski veriye dokunmaz. */
export function yedegiOku(metin: string, goclar: Goclar = GOCLER): Result<Task[], YedekHatasi> {
  const json = jsonOku(metin);
  if (!json.ok) return json;
  const zarf = ZarfSchema.safeParse(json.value);
  if (!zarf.success) return err("yanlis-sema");
  if (zarf.data.surum > YEDEK_SURUMU) return err("gelecek-surum");
  const gocmus = gocUygula(zarf.data, zarf.data.surum, goclar);
  if (!gocmus.ok) return gocmus;
  const guncel = GuncelSchema.safeParse(gocmus.value);
  return guncel.success ? ok(guncel.data.gorevler) : err("yanlis-sema");
}
