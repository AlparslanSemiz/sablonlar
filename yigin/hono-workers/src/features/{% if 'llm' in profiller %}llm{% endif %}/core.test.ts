import { describe, expect, it } from "vitest";
import { err, ok, type Result } from "../../shared/result";
import {
  type ButceDeposu,
  butceNedeni,
  gercekToken,
  girdiyiDogrula,
  gunAnahtari,
  type Kullanim,
  MAKS_GIRDI_KARAKTER,
  type Saglayici,
  type SaglayiciHatasi,
  type SaglayiciIstegi,
  type SaglayiciYaniti,
  type Tavan,
  tahminiToken,
} from "./core";
import { enSonIstem, istemiDoldur, METIN_ISARETI } from "./istemler";
import { ciktiyiDogrula, OZET_EN_COK } from "./sema";
import { type LlmDeps, ozetle } from "./use-cases";

const AN = new Date("2026-03-01T10:00:00.000Z");
const GUN = "2026-03-01";
const TAVAN: Tavan = { gunlukIstek: 3, gunlukToken: 2000, maksCiktiToken: 100 };
const GECERLI_YANIT = JSON.stringify({ ozet: "Kısa özet.", etiketler: ["kargo"] });

type SahteButce = ButceDeposu & { gunler: Map<string, Kullanim> };

// Sahte bütçe deposu: d1-butce.ts ile aynı sözleşme (tavan aşılacaksa hiçbir şey ayrılmaz).
function sahteButce(): SahteButce {
  const gunler = new Map<string, Kullanim>();
  return {
    gunler,
    async rezerve(gun, tahmin, tavan) {
      const k = gunler.get(gun) ?? { istek: 0, token: 0 };
      if (k.istek >= tavan.gunlukIstek || k.token + tahmin > tavan.gunlukToken) return false;
      gunler.set(gun, { istek: k.istek + 1, token: k.token + tahmin });
      return true;
    },
    async duzelt(gun, fark) {
      const k = gunler.get(gun) ?? { istek: 0, token: 0 };
      gunler.set(gun, { ...k, token: Math.max(0, k.token + fark) });
    },
    async oku(gun) {
      return gunler.get(gun) ?? { istek: 0, token: 0 };
    },
  };
}

function sahteSaglayici(yanit: Result<SaglayiciYaniti, SaglayiciHatasi>) {
  const istekler: SaglayiciIstegi[] = [];
  const saglayici: Saglayici = {
    async tamamla(istek) {
      istekler.push(istek);
      return yanit;
    },
  };
  return { istekler, saglayici };
}

const iyiYanit = (girdi = 50, cikti = 20): Result<SaglayiciYaniti, never> =>
  ok({ metin: GECERLI_YANIT, girdiToken: girdi, ciktiToken: cikti });

function bagimlilik(saglayici: Saglayici, butce = sahteButce(), tavan = TAVAN): LlmDeps {
  return { saglayici, butce, tavan, now: () => AN };
}

describe("core", () => {
  it("girdiyiDogrula: metin kırpılır; boş, çok uzun ve metin olmayan reddedilir", () => {
    expect(girdiyiDogrula("  merhaba  ")).toEqual(ok("merhaba"));
    expect(girdiyiDogrula("   ")).toEqual(err("gecersiz_girdi"));
    expect(girdiyiDogrula("x".repeat(MAKS_GIRDI_KARAKTER + 1))).toEqual(err("gecersiz_girdi"));
    expect(girdiyiDogrula("x".repeat(MAKS_GIRDI_KARAKTER)).ok).toBe(true);
    expect(girdiyiDogrula(42)).toEqual(err("gecersiz_girdi"));
    expect(girdiyiDogrula(undefined)).toEqual(err("gecersiz_girdi"));
  });

  it("gunAnahtari: UTC günü", () => {
    expect(gunAnahtari(new Date("2026-03-01T23:59:59.999Z"))).toBe("2026-03-01");
  });

  it("tahminiToken: girdi tahmini + izin verilen en çok çıktı", () => {
    expect(tahminiToken("abc", "def", TAVAN)).toBe(2 + TAVAN.maksCiktiToken);
  });

  it("butceNedeni: istek tavanı doluysa istek, değilse token", () => {
    expect(butceNedeni({ istek: 3, token: 0 }, TAVAN)).toBe("istek_tavani");
    expect(butceNedeni({ istek: 1, token: 1990 }, TAVAN)).toBe("token_tavani");
  });

  it("gercekToken: girdi + çıktı", () => {
    expect(gercekToken({ metin: "", girdiToken: 5, ciktiToken: 7 })).toBe(12);
  });
});

describe("istemler", () => {
  it("enSonIstem en yüksek sürümü verir; bilinmeyen ad undefined", () => {
    expect(enSonIstem("ozet")?.surum).toBe(2);
    expect(enSonIstem("yok")).toBeUndefined();
  });

  it("istemiDoldur: metin işaretin yerine konur; metnin içindeki işaret ve $ etkisiz", () => {
    const istem = enSonIstem("ozet");
    if (istem === undefined) throw new Error("istem yok");
    const dolu = istemiDoldur(istem, `a ${METIN_ISARETI} $& b`);
    expect(dolu).toContain(`a ${METIN_ISARETI} $& b`);
    expect(dolu.startsWith("Metin:")).toBe(true);
  });
});

describe("sema (çıktı doğrulama)", () => {
  it("geçerli JSON ve ```json çitli JSON kabul edilir", () => {
    expect(ciktiyiDogrula(GECERLI_YANIT).ok).toBe(true);
    expect(ciktiyiDogrula(`\`\`\`json\n${GECERLI_YANIT}\n\`\`\``).ok).toBe(true);
  });

  it("şemaya uymayan çıktı reddedilir: JSON değil, alan eksik, uzun özet, fazla etiket, yanlış tip", () => {
    const kotu = [
      "merhaba dünya",
      JSON.stringify({ ozet: "x" }),
      JSON.stringify({ ozet: "x".repeat(OZET_EN_COK + 1), etiketler: [] }),
      JSON.stringify({ ozet: "x", etiketler: ["a", "b", "c", "d", "e", "f"] }),
      JSON.stringify({ ozet: 5, etiketler: [] }),
      JSON.stringify([1, 2]),
    ];
    for (const metin of kotu) expect(ciktiyiDogrula(metin)).toEqual(err("gecersiz_cikti"));
  });
});

describe("ozetle (use-case)", () => {
  it("mutlu yol: istem sağlayıcıya gider, çıktı doğrulanır, gerçek token düzeltilir", async () => {
    const { saglayici, istekler } = sahteSaglayici(iyiYanit(50, 20));
    const butce = sahteButce();
    const sonuc = await ozetle(bagimlilik(saglayici, butce), "kargo geç geldi");
    expect(sonuc).toEqual(ok({ ozet: "Kısa özet.", etiketler: ["kargo"] }));
    expect(istekler).toHaveLength(1);
    expect(istekler[0]?.kullanici).toContain("kargo geç geldi");
    expect(istekler[0]?.maksCiktiToken).toBe(TAVAN.maksCiktiToken);
    expect(butce.gunler.get(GUN)).toEqual({ istek: 1, token: 70 });
  });

  it("geçersiz girdi: sağlayıcıya ve bütçeye dokunulmaz", async () => {
    const { saglayici, istekler } = sahteSaglayici(iyiYanit());
    const butce = sahteButce();
    expect(await ozetle(bagimlilik(saglayici, butce), "")).toEqual(err("gecersiz_girdi"));
    expect(istekler).toHaveLength(0);
    expect(butce.gunler.size).toBe(0);
  });

  it("bütçe kesici: günlük istek tavanı dolunca sağlayıcıya gidilmez", async () => {
    const { saglayici, istekler } = sahteSaglayici(iyiYanit(1, 1));
    const deps = bagimlilik(saglayici);
    for (let i = 0; i < TAVAN.gunlukIstek; i++) expect((await ozetle(deps, "metin")).ok).toBe(true);
    expect(await ozetle(deps, "metin")).toEqual(err("istek_tavani"));
    expect(istekler).toHaveLength(TAVAN.gunlukIstek);
  });

  it("bütçe kesici: token tavanı çağrıdan ÖNCE uygulanır (tahmin sığmıyorsa sağlayıcıya gidilmez)", async () => {
    const { saglayici, istekler } = sahteSaglayici(iyiYanit(1, 1));
    const butce = sahteButce();
    butce.gunler.set(GUN, { istek: 0, token: TAVAN.gunlukToken - 50 });
    expect(await ozetle(bagimlilik(saglayici, butce), "metin")).toEqual(err("token_tavani"));
    expect(istekler).toHaveLength(0);
  });

  it("bütçe kesici: tek çağrının en kötü maliyeti günlük tavandan büyükse hep reddedilir", async () => {
    const { saglayici, istekler } = sahteSaglayici(iyiYanit());
    const dar = { ...TAVAN, gunlukToken: 50 };
    expect(await ozetle(bagimlilik(saglayici, sahteButce(), dar), "metin")).toEqual(
      err("token_tavani"),
    );
    expect(istekler).toHaveLength(0);
  });

  it("farklı gün yeni sayaçtır", async () => {
    const { saglayici } = sahteSaglayici(iyiYanit(1, 1));
    const butce = sahteButce();
    const dun = {
      ...bagimlilik(saglayici, butce),
      now: () => new Date("2026-02-28T10:00:00.000Z"),
    };
    for (let i = 0; i < TAVAN.gunlukIstek; i++) await ozetle(dun, "metin");
    expect((await ozetle(bagimlilik(saglayici, butce), "metin")).ok).toBe(true);
  });

  it("sağlayıcı hatasında token iade edilir, hata aynen döner", async () => {
    const { saglayici } = sahteSaglayici(err("zaman_asimi"));
    const butce = sahteButce();
    expect(await ozetle(bagimlilik(saglayici, butce), "metin")).toEqual(err("zaman_asimi"));
    expect(butce.gunler.get(GUN)).toEqual({ istek: 1, token: 0 });
  });

  it("şemaya uymayan model çıktısı reddedilir (gecersiz_cikti), token yine de sayılır", async () => {
    const { saglayici } = sahteSaglayici(
      ok({ metin: "JSON değil", girdiToken: 10, ciktiToken: 5 }),
    );
    const butce = sahteButce();
    expect(await ozetle(bagimlilik(saglayici, butce), "metin")).toEqual(err("gecersiz_cikti"));
    expect(butce.gunler.get(GUN)?.token).toBe(15);
  });
});
