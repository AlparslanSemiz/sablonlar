import { err, ok, type Result } from "../../shared/result";
import {
  type ButceDeposu,
  butceNedeni,
  gercekToken,
  girdiyiDogrula,
  gunAnahtari,
  type LlmHata,
  type Saglayici,
  type Tavan,
  tahminiToken,
} from "./core";
import { enSonIstem, istemiDoldur } from "./istemler";
import { ciktiyiDogrula, type OzetCiktisi } from "./sema";

// Bağımlılıklar düz nesne olarak gelir; test sahtesini, canlı adaptörleri index.ts verir.
export type LlmDeps = { saglayici: Saglayici; butce: ButceDeposu; tavan: Tavan; now: () => Date };

/**
 * Metni özetler. Sıra sabittir: girdi doğrulama, bütçe rezervasyonu (SERT KESİCİ: sağlayıcıya
 * gitmeden önce), sağlayıcı çağrısı, gerçek kullanımla düzeltme, çıktıyı şemayla doğrulama.
 */
export async function ozetle(deps: LlmDeps, ham: unknown): Promise<Result<OzetCiktisi, LlmHata>> {
  const metin = girdiyiDogrula(ham);
  if (!metin.ok) return metin;
  const istem = enSonIstem("ozet");
  if (istem === undefined) throw new Error("ozet istemi tanımlı değil");
  const sistem = istem.sistem;
  const kullanici = istemiDoldur(istem, metin.value);

  const gun = gunAnahtari(deps.now());
  const tahmin = tahminiToken(sistem, kullanici, deps.tavan);
  const ayrildi =
    tahmin <= deps.tavan.gunlukToken && (await deps.butce.rezerve(gun, tahmin, deps.tavan));
  if (!ayrildi) return err(await reddedilmeNedeni(deps, gun, tahmin));

  const yanit = await deps.saglayici.tamamla({
    sistem,
    kullanici,
    maksCiktiToken: deps.tavan.maksCiktiToken,
  });
  // Sağlayıcı hatasında token harcanmadı sayılır (istek sayısı kalır: deneme de bir istektir).
  await deps.butce.duzelt(gun, yanit.ok ? gercekToken(yanit.value) - tahmin : -tahmin);
  if (!yanit.ok) return yanit;
  const cikti = ciktiyiDogrula(yanit.value.metin);
  return cikti.ok ? ok(cikti.value) : cikti;
}

async function reddedilmeNedeni(
  deps: LlmDeps,
  gun: string,
  tahmin: number,
): Promise<"istek_tavani" | "token_tavani"> {
  if (tahmin > deps.tavan.gunlukToken) return "token_tavani";
  return butceNedeni(await deps.butce.oku(gun), deps.tavan);
}
