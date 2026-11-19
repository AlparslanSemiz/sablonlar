import type { Kimlik } from "../../shared/authorize";
import { err, ok, type Result } from "../../shared/result";
import {
  BELIRTEC_BAYT,
  base64url,
  epostaAyristir,
  type HesapDeposu,
  type Kripto,
  oturumDurumu,
  parolaDenetle,
  sonKullanmaHesapla,
  VARSAYILAN_ROLLER,
  yenidenOzetlenmeli,
} from "./core";

export type HesapDeps = {
  depo: HesapDeposu;
  kripto: Kripto;
  rastgele: (n: number) => Uint8Array;
  simdi: () => Date;
  yeniId: () => string;
  ayar: { parolaTekrar: number; oturumGun: number };
};

export type Giris = { eposta: string; parola: string };
export type YeniOturum = { belirtec: string; sonKullanma: number };
export type DogrulanmisOturum = { kimlik: Kimlik; eposta: string; yeniSonKullanma?: number };

async function oturumAc(deps: HesapDeps, kullaniciId: string): Promise<YeniOturum> {
  const belirtec = base64url(deps.rastgele(BELIRTEC_BAYT));
  const sonKullanma = sonKullanmaHesapla(deps.simdi().getTime(), deps.ayar.oturumGun);
  const id = await deps.kripto.belirtecOzetle(belirtec);
  await deps.depo.oturumEkle({ id, kullaniciId, sonKullanma });
  return { belirtec, sonKullanma };
}

// Kayıt: e-posta ve parola kenarda ayrıştırılmış düz metindir; kurallar burada uygulanır.
export async function kayitOl(
  deps: HesapDeps,
  girdi: Giris,
): Promise<Result<YeniOturum, string[]>> {
  const eposta = epostaAyristir(girdi.eposta);
  const parola = parolaDenetle(girdi.parola);
  const hatalar = [eposta, parola].flatMap((r) => (r.ok ? [] : [r.error]));
  if (!(eposta.ok && parola.ok)) return err(hatalar);
  const kullanici = {
    id: deps.yeniId(),
    eposta: eposta.value,
    parolaOzeti: await deps.kripto.parolaOzetle(parola.value, deps.ayar.parolaTekrar),
    olusturma: deps.simdi().toISOString(),
  };
  const eklendi = await deps.depo.kullaniciEkle(kullanici);
  if (!eklendi.ok) return err(["Bu e-posta ile kayıt olunamadı."]);
  return ok(await oturumAc(deps, kullanici.id));
}

// Giriş: kullanıcı yoksa da bir özet hesaplanır ki yanıt süresi hesabın varlığını ele vermesin.
export async function girisYap(deps: HesapDeps, girdi: Giris): Promise<Result<YeniOturum, string>> {
  const hata = "E-posta ya da parola hatalı.";
  const eposta = epostaAyristir(girdi.eposta);
  const kullanici = eposta.ok ? await deps.depo.kullaniciBul(eposta.value) : undefined;
  if (kullanici === undefined) {
    await deps.kripto.parolaOzetle(girdi.parola, deps.ayar.parolaTekrar);
    return err(hata);
  }
  if (!(await deps.kripto.parolaDogrula(girdi.parola, kullanici.parolaOzeti))) return err(hata);
  if (yenidenOzetlenmeli(kullanici.parolaOzeti, deps.ayar.parolaTekrar)) {
    const yeni = await deps.kripto.parolaOzetle(girdi.parola, deps.ayar.parolaTekrar);
    await deps.depo.parolaGuncelle(kullanici.id, yeni);
  }
  return ok(await oturumAc(deps, kullanici.id));
}

// Çerezdeki belirteç doğrulanır; süresi dolan silinir, yarısı geçen uzatılır.
export async function oturumDogrula(
  deps: HesapDeps,
  belirtec: string,
): Promise<DogrulanmisOturum | undefined> {
  const id = await deps.kripto.belirtecOzetle(belirtec);
  const bulunan = await deps.depo.oturumBul(id);
  if (bulunan === undefined) return undefined;
  const simdi = deps.simdi().getTime();
  const durum = oturumDurumu(bulunan.oturum, simdi, deps.ayar.oturumGun);
  if (durum === "gecersiz") {
    await deps.depo.oturumSil(id);
    return undefined;
  }
  const kimlik: Kimlik = { id: bulunan.oturum.kullaniciId, roller: VARSAYILAN_ROLLER };
  if (durum === "gecerli") return { kimlik, eposta: bulunan.eposta };
  const yeniSonKullanma = sonKullanmaHesapla(simdi, deps.ayar.oturumGun);
  await deps.depo.oturumUzat(id, yeniSonKullanma);
  return { kimlik, eposta: bulunan.eposta, yeniSonKullanma };
}

export async function cikisYap(deps: HesapDeps, belirtec: string): Promise<void> {
  await deps.depo.oturumSil(await deps.kripto.belirtecOzetle(belirtec));
}
