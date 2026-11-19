import { describe, expect, it } from "vitest";
import {
  ayristirBekleme,
  type BeklemeDeposu,
  type BeklemePortlari,
  belirtecGecerli,
  cik,
  type Kayit,
  kaydol,
  type OnayMesaji,
  onayla,
  onayMetni,
} from "./core";

const BELIRTEC = "a".repeat(32);

function sahte(
  ayar: { var?: boolean; hiz?: boolean; turnstile?: boolean | "hata"; depoHatasi?: boolean } = {},
) {
  const kayitlar: Kayit[] = [];
  const mesajlar: OnayMesaji[] = [];
  let sayac = 0;
  const depo: BeklemeDeposu = {
    ekle: async (k) => {
      if (ayar.depoHatasi) throw new Error("depo kapalı");
      if (ayar.var) return false;
      kayitlar.push(k);
      return true;
    },
    onayla: async (b) => (b === BELIRTEC ? "de" : undefined),
    sil: async (b) => (b === BELIRTEC ? "en" : undefined),
    onaysizlariSil: async () => 0,
  };
  const portlar: BeklemePortlari = {
    depo,
    onay: { gonder: async (m) => void mesajlar.push(m) },
    turnstile: {
      dogrula: async () => {
        if (ayar.turnstile === "hata") throw new Error("ağ yok");
        return ayar.turnstile ?? true;
      },
    },
    hizSiniri: { izinVer: async () => ayar.hiz ?? true },
    belirtec: () => `${(sayac++).toString(16).padStart(32, "0")}`,
    simdi: () => 1_000,
  };
  return { portlar, kayitlar, mesajlar };
}

const girdi = {
  eposta: "ayse@example.com",
  jeton: "j",
  dil: "de" as const,
  ip: "198.51.100.9",
  kok: "https://ornek.example.com",
};

describe("ayristirBekleme", () => {
  it("e-postayı küçük harfe çevirip kırpar; dil ve belirteci alır", () => {
    const a = ayristirBekleme(
      { eposta: "  Ayse@Example.com ", dil: "en", "cf-turnstile-response": "j" },
      "tr",
    );
    expect(a).toEqual({ tur: "tamam", eposta: "ayse@example.com", jeton: "j", dil: "en" });
  });

  it("honeypot doluysa bot; geçersiz ya da uzun e-posta geçersiz", () => {
    expect(ayristirBekleme({ eposta: "a@b.example", website: "x" }, "tr")).toEqual({
      tur: "honeypot",
      dil: "tr",
    });
    expect(ayristirBekleme({ eposta: "bozuk" }, "tr")).toEqual({ tur: "gecersiz", dil: "tr" });
    expect(ayristirBekleme({ eposta: `${"a".repeat(200)}@b.example` }, "tr").tur).toBe("gecersiz");
    expect(ayristirBekleme({}, "en")).toEqual({ tur: "gecersiz", dil: "en" });
  });
});

describe("belirtecGecerli", () => {
  it("yalnız 32-64 onaltılık karakter geçerli", () => {
    expect(belirtecGecerli(BELIRTEC)).toBe(true);
    expect(belirtecGecerli("a".repeat(31))).toBe(false);
    expect(belirtecGecerli("A".repeat(32))).toBe(false);
    expect(belirtecGecerli("a'; DROP TABLE bekleme;--")).toBe(false);
    expect(belirtecGecerli(null)).toBe(false);
  });
});

describe("kaydol (çift onay)", () => {
  it("yeni kayıt onay bekler; e-posta iki ayrı belirteçli bağlantıyla gider", async () => {
    const { portlar, kayitlar, mesajlar } = sahte();
    expect(await kaydol(girdi, portlar)).toBe("kontrol-et");
    expect(kayitlar).toHaveLength(1);
    expect(kayitlar[0]).toMatchObject({
      eposta: "ayse@example.com",
      durum: "onay-bekliyor",
      olusturma: 1_000,
    });
    expect(kayitlar[0]?.onayBelirteci).not.toBe(kayitlar[0]?.cikisBelirteci);
    expect(mesajlar[0]?.onayUrl).toBe(
      `https://ornek.example.com/api/bekleme/onayla?t=${kayitlar[0]?.onayBelirteci}`,
    );
    expect(mesajlar[0]?.cikisUrl).toBe(
      `https://ornek.example.com/api/bekleme/cik?t=${kayitlar[0]?.cikisBelirteci}`,
    );
  });

  it("zaten kayıtlı adres sızdırılmaz: aynı yanıt, ikinci e-posta yok", async () => {
    const { portlar, mesajlar } = sahte({ var: true });
    expect(await kaydol(girdi, portlar)).toBe("kontrol-et");
    expect(mesajlar).toHaveLength(0);
  });

  it("hız sınırı aşıldıysa Turnstile ve depoya gidilmez", async () => {
    const { portlar, kayitlar } = sahte({ hiz: false });
    expect(await kaydol(girdi, portlar)).toBe("cok-fazla");
    expect(kayitlar).toHaveLength(0);
  });

  it("Turnstile: geçersiz, belirteçsiz, ulaşılamaz", async () => {
    expect(await kaydol(girdi, sahte({ turnstile: false }).portlar)).toBe("dogrulama-hatasi");
    expect(await kaydol({ ...girdi, jeton: "" }, sahte().portlar)).toBe("dogrulama-hatasi");
    expect(await kaydol(girdi, sahte({ turnstile: "hata" }).portlar)).toBe("hata");
  });

  it("depo hatasında hata döner ve e-posta gönderilmez", async () => {
    const { portlar, mesajlar } = sahte({ depoHatasi: true });
    expect(await kaydol({ ...girdi, ip: undefined }, portlar)).toBe("hata");
    expect(mesajlar).toHaveLength(0);
  });
});

describe("onayla ve cik", () => {
  it("geçerli belirteç dili döndürür; bilinmeyen ya da bozuk belirteç geçersiz bağlantıdır", async () => {
    const { portlar } = sahte();
    expect(await onayla(BELIRTEC, portlar.depo)).toEqual({ durum: "tamam", dil: "de" });
    expect(await onayla("b".repeat(32), portlar.depo)).toEqual({
      durum: "gecersiz-baglanti",
      dil: undefined,
    });
    expect(await onayla("bozuk", portlar.depo)).toEqual({
      durum: "gecersiz-baglanti",
      dil: undefined,
    });
    expect(await onayla(null, portlar.depo)).toEqual({
      durum: "gecersiz-baglanti",
      dil: undefined,
    });
  });

  it("çıkış bağlantısı kaydı siler (abonelikten çıkma ve silme)", async () => {
    const { portlar } = sahte();
    expect(await cik(BELIRTEC, portlar.depo)).toEqual({ durum: "tamam", dil: "en" });
    expect(await cik("c".repeat(32), portlar.depo)).toEqual({
      durum: "gecersiz-baglanti",
      dil: undefined,
    });
    expect(await cik(null, portlar.depo)).toEqual({ durum: "gecersiz-baglanti", dil: undefined });
  });
});

describe("onayMetni", () => {
  it("her dilde onay ve çıkış bağlantısını taşır", () => {
    for (const dil of ["tr", "en", "de"] as const) {
      const m = onayMetni({
        eposta: "a@b.example",
        dil,
        onayUrl: "https://x/onay",
        cikisUrl: "https://x/cik",
      });
      expect(m.konu.length).toBeGreaterThan(5);
      expect(m.metin).toContain("https://x/onay");
      expect(m.metin).toContain("https://x/cik");
    }
  });
});
