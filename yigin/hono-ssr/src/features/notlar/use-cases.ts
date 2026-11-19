import { err, ok, type Result } from "../../shared/result";
import { LISTE_SINIRI, metinAyristir, type Not, type NotDeposu } from "./core";

export type NotDeps = { depo: NotDeposu; simdi: () => Date; yeniId: () => string };

export function notlariListele(deps: NotDeps, sahipId: string): Promise<Not[]> {
  return deps.depo.listele(sahipId, LISTE_SINIRI);
}

export async function notEkle(
  deps: NotDeps,
  sahipId: string,
  ham: string,
): Promise<Result<Not, string>> {
  const metin = metinAyristir(ham);
  if (!metin.ok) return err(metin.error);
  const not = {
    id: deps.yeniId(),
    sahipId,
    metin: metin.value,
    olusturma: deps.simdi().toISOString(),
  };
  await deps.depo.ekle(not);
  return ok(not);
}

export function notSil(deps: NotDeps, sahipId: string, id: string): Promise<boolean> {
  return deps.depo.sil(id, sahipId);
}
