import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { err, ok } from "../../shared/result";
import {
  type Bildirici,
  butceBitti,
  type Durum,
  durumMetni,
  ISLER,
  isAnahtari,
  isBul,
  PARTI_BOYUTU,
  SAKLAMA_GUN,
  saklamaSiniri,
  sirEsit,
  sohbetIzinli,
  type TalepKaydi,
  takilmaSiniri,
  telegramKomutu,
  ZAMAN_BUTCESI_MS,
  type ZamanliStore,
} from "./core";
import { calistir, telegramGuncellemesi, type ZamanliDeps } from "./use-cases";

const AN = new Date("2026-03-01T06:00:00.000Z");
const CRON = "0 6 * * *";
const OLAY = { cron: CRON, scheduledTime: AN.getTime() };

type SahteStore = ZamanliStore & {
  kayitlar: Map<string, Durum>;
  talepler: TalepKaydi[];
  temizlikler: number[];
};

// Sahte store: veritabanı yok; d1-store.ts ile aynı sözleşme bellekte (tamam bir daha alınmaz,
// hata yeniden alınır).
function sahteStore(temizlikSonuclari: number[] = [0]): SahteStore {
  const kayitlar = new Map<string, Durum>();
  const talepler: TalepKaydi[] = [];
  const temizlikler: number[] = [];
  return {
    kayitlar,
    talepler,
    temizlikler,
    async talepEt(t) {
      talepler.push(t);
      const mevcut = kayitlar.get(t.anahtar);
      if (mevcut !== undefined && mevcut !== "hata") return false;
      kayitlar.set(t.anahtar, "calisiyor");
      return true;
    },
    async isaretle(anahtar, durum) {
      kayitlar.set(anahtar, durum);
    },
    async sonCalisma() {
      return undefined;
    },
    async temizle(_oncesi, limit) {
      temizlikler.push(limit);
      return temizlikSonuclari[temizlikler.length - 1] ?? 0;
    },
  };
}

function sahteBildirici(sonuc: "tamam" | "hata" = "tamam") {
  const mesajlar: string[] = [];
  const bildirici: Bildirici = {
    async gonder(mesaj) {
      mesajlar.push(mesaj);
      return sonuc === "tamam" ? ok(undefined) : err("gonderilemedi");
    },
  };
  return { mesajlar, bildirici };
}

function bagimliliklar(store: ZamanliStore, bildirici: Bildirici, simdi = () => AN): ZamanliDeps {
  return { store, bildirici, now: simdi };
}

describe("core", () => {
  it("isBul: bilinen cron işi verir, bilinmeyen için undefined", () => {
    expect(isBul(CRON)?.ad).toBe("gunluk-ozet");
    expect(isBul("1 2 3 4 5")).toBeUndefined();
  });

  it("isAnahtari: aynı cron + aynı an aynı anahtar, farklı an farklı", () => {
    expect(isAnahtari(CRON, AN.getTime())).toBe(isAnahtari(CRON, AN.getTime()));
    expect(isAnahtari(CRON, AN.getTime())).not.toBe(isAnahtari(CRON, AN.getTime() + 60_000));
    expect(isAnahtari(CRON, AN.getTime())).toBe("0 6 * * *|2026-03-01T06:00:00.000Z");
  });

  it("saklamaSiniri ve takilmaSiniri: geriye doğru hesaplar", () => {
    expect(saklamaSiniri(AN)).toBe(new Date(AN.getTime() - SAKLAMA_GUN * 86_400_000).toISOString());
    expect(takilmaSiniri(AN)).toBe("2026-03-01T05:45:00.000Z");
  });

  it("butceBitti: süre bütçesi dolunca true", () => {
    expect(butceBitti(1000, 1000 + ZAMAN_BUTCESI_MS - 1)).toBe(false);
    expect(butceBitti(1000, 1000 + ZAMAN_BUTCESI_MS)).toBe(true);
  });

  it("sirEsit: eşit sır true; farklı, kısa, uzun, tanımsız ve boş sır false", () => {
    expect(sirEsit("gizli-sir-1234567", "gizli-sir-1234567")).toBe(true);
    expect(sirEsit("gizli-sir-1234568", "gizli-sir-1234567")).toBe(false);
    expect(sirEsit("gizli", "gizli-sir-1234567")).toBe(false);
    expect(sirEsit("gizli-sir-1234567-fazla", "gizli-sir-1234567")).toBe(false);
    expect(sirEsit(undefined, "gizli-sir-1234567")).toBe(false);
    expect(sirEsit("x", undefined)).toBe(false);
    expect(sirEsit("", "")).toBe(false);
  });

  it("sohbetIzinli: yalnız yapılandırılmış sohbet izinli", () => {
    expect(sohbetIzinli("42", "42")).toBe(true);
    expect(sohbetIzinli("43", "42")).toBe(false);
    expect(sohbetIzinli("42", undefined)).toBe(false);
    expect(sohbetIzinli("", "")).toBe(false);
  });

  it("telegramKomutu: /durum ve /durum@bot komuttur, başkası değil", () => {
    expect(telegramKomutu("/durum")).toBe("durum");
    expect(telegramKomutu("/durum@urun_bot")).toBe("durum");
    expect(telegramKomutu("/durumx")).toBe("yok");
    expect(telegramKomutu("merhaba")).toBe("yok");
  });

  it("durumMetni: kayıt yoksa ve varsa", () => {
    expect(durumMetni(undefined)).toContain("Henüz");
    expect(
      durumMetni({ cron: CRON, zamanlandi: "2026-03-01T06:00:00.000Z", durum: "tamam" }),
    ).toContain("tamam");
  });

  it("wrangler.jsonc: production cron'ları ISLER ile birebir aynı (sürüklenme yok)", () => {
    const metin = readFileSync(resolve(import.meta.dirname, "../../../wrangler.jsonc"), "utf8");
    const yorumsuz = metin.replace(/^\s*\/\/.*$/gm, "");
    const production = /"production"\s*:\s*\{[\s\S]*?"crons"\s*:\s*\[([^\]]*)\]/.exec(yorumsuz);
    const crons = [...(production?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(crons.sort()).toEqual(ISLER.map((i) => i.cron).sort());
    expect(crons.length).toBeLessThanOrEqual(5); // hesap başına 5 cron sınırı (README, ADR 0008)
  });
});

describe("calistir (use-case)", () => {
  it("bilinmeyen cron: hata, store'a dokunulmaz", async () => {
    const store = sahteStore();
    const { bildirici, mesajlar } = sahteBildirici();
    const sonuc = await calistir(bagimliliklar(store, bildirici), {
      cron: "9 9 * * *",
      scheduledTime: 1,
    });
    expect(sonuc).toEqual(err("bilinmeyen_cron"));
    expect(store.talepler).toHaveLength(0);
    expect(mesajlar).toHaveLength(0);
  });

  it("ilk tetik bildirim gönderir ve kaydı tamam yapar", async () => {
    const store = sahteStore();
    const { bildirici, mesajlar } = sahteBildirici();
    const sonuc = await calistir(bagimliliklar(store, bildirici), OLAY);
    expect(sonuc).toEqual(ok("tamam"));
    expect(mesajlar).toEqual([ISLER[0]?.mesaj]);
    expect(store.kayitlar.get(isAnahtari(CRON, AN.getTime()))).toBe("tamam");
  });

  it("aynı cron + planlı an ikinci kez gelirse bildirim tekrar gönderilmez (idempotency)", async () => {
    const store = sahteStore();
    const { bildirici, mesajlar } = sahteBildirici();
    const deps = bagimliliklar(store, bildirici);
    await calistir(deps, OLAY);
    const ikinci = await calistir(deps, OLAY);
    expect(ikinci).toEqual(ok("atlandi"));
    expect(mesajlar).toHaveLength(1);
    const ertesi = await calistir(deps, { ...OLAY, scheduledTime: AN.getTime() + 86_400_000 });
    expect(ertesi).toEqual(ok("tamam"));
    expect(mesajlar).toHaveLength(2);
  });

  it("bildirim başarısızsa kayıt hata olur ve aynı tetik yeniden denenir", async () => {
    const store = sahteStore();
    const kotu = sahteBildirici("hata");
    const sonuc = await calistir(bagimliliklar(store, kotu.bildirici), OLAY);
    expect(sonuc).toEqual(err("gonderilemedi"));
    expect(store.kayitlar.get(isAnahtari(CRON, AN.getTime()))).toBe("hata");
    const iyi = sahteBildirici();
    expect(await calistir(bagimliliklar(store, iyi.bildirici), OLAY)).toEqual(ok("tamam"));
    expect(iyi.mesajlar).toHaveLength(1);
  });

  it("temizlik: tam parti dönerse sürer, MAKS_PARTI'de durur", async () => {
    const store = sahteStore(Array(20).fill(PARTI_BOYUTU));
    await calistir(bagimliliklar(store, sahteBildirici().bildirici), OLAY);
    expect(store.temizlikler).toHaveLength(5);
  });

  it("temizlik: kısmi parti dönünce durur", async () => {
    const store = sahteStore([PARTI_BOYUTU, 3, PARTI_BOYUTU]);
    await calistir(bagimliliklar(store, sahteBildirici().bildirici), OLAY);
    expect(store.temizlikler).toHaveLength(2);
  });

  it("temizlik: süre bütçesi bitmişse hiç parti çalışmaz", async () => {
    const store = sahteStore([PARTI_BOYUTU]);
    let cagri = 0;
    const simdi = () => new Date(AN.getTime() + (cagri++ < 2 ? 0 : ZAMAN_BUTCESI_MS));
    await calistir(bagimliliklar(store, sahteBildirici().bildirici, simdi), OLAY);
    expect(store.temizlikler).toHaveLength(0);
  });
});

describe("telegramGuncellemesi (use-case)", () => {
  const deps = () => {
    const { bildirici, mesajlar } = sahteBildirici();
    return { d: bagimliliklar(sahteStore(), bildirici), mesajlar };
  };

  it("izinli sohbetin /durum komutunu yanıtlar", async () => {
    const { d, mesajlar } = deps();
    const sonuc = await telegramGuncellemesi(d, { sohbetId: "42", metin: "/durum" }, "42");
    expect(sonuc).toEqual(ok("yanitlandi"));
    expect(mesajlar).toHaveLength(1);
  });

  it("başka sohbeti ve başka metni yok sayar", async () => {
    const { d, mesajlar } = deps();
    expect(await telegramGuncellemesi(d, { sohbetId: "7", metin: "/durum" }, "42")).toEqual(
      ok("yoksayildi"),
    );
    expect(await telegramGuncellemesi(d, { sohbetId: "42", metin: "selam" }, "42")).toEqual(
      ok("yoksayildi"),
    );
    expect(await telegramGuncellemesi(d, { sohbetId: "42", metin: "/durum" }, undefined)).toEqual(
      ok("yoksayildi"),
    );
    expect(mesajlar).toHaveLength(0);
  });

  it("yanıt gönderilemezse hata döner", async () => {
    const d = bagimliliklar(sahteStore(), sahteBildirici("hata").bildirici);
    expect(await telegramGuncellemesi(d, { sohbetId: "42", metin: "/durum" }, "42")).toEqual(
      err("gonderilemedi"),
    );
  });
});
