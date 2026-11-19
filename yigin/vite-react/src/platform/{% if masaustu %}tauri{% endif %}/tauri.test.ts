// @vitest-environment jsdom
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Task } from "../../features/tasks/core.ts";
import { yedegiYaz } from "../../features/tasks/yedek.ts";
import { type Cagir, createTauriTaskStore, TAURI_DEPO_ANAHTARI } from "./depo.ts";
import { type BulunanGuncelleme, createTauriGuncelleme } from "./guncelleyici.ts";

afterEach(clearMocks);

const SIMDI = 1_700_000_000_000;
const gorev = (id: string): Task => ({ id, title: `t-${id}`, done: false, createdAt: 1 });

/** Rust `depo_*` komutlarının bellekteki karşılığı, gerçek `invoke` üstünde (@tauri-apps/api/mocks). */
function sahteRust(baslangic: Record<string, string> = {}) {
  const dosyalar = new Map(Object.entries(baslangic));
  const komutlar: string[] = [];
  mockIPC((komut, args) => {
    komutlar.push(komut);
    const { anahtar, metin } = args as { anahtar: string; metin?: string };
    if (komut === "depo_oku") return dosyalar.get(anahtar) ?? null;
    if (komut === "depo_yaz") return void dosyalar.set(anahtar, metin ?? "");
    if (komut === "depo_sil") return void dosyalar.delete(anahtar);
    throw new Error(`bilinmeyen komut: ${komut}`);
  });
  return { dosyalar, komutlar };
}

describe("createTauriTaskStore (gerçek invoke, sahte IPC)", () => {
  it("boş depoda boş liste; kaydeder ve geri okur (şema sürümlü JSON)", async () => {
    const rust = sahteRust();
    const depo = createTauriTaskStore(() => SIMDI);
    expect(await depo.load()).toEqual({ tasks: [], quarantine: null });
    await depo.save([gorev("a")]);
    expect(rust.dosyalar.get(TAURI_DEPO_ANAHTARI)).toBe(yedegiYaz([gorev("a")]));
    expect((await depo.load()).tasks).toEqual([gorev("a")]);
    expect(rust.komutlar).toEqual(["depo_oku", "depo_yaz", "depo_oku"]);
  });

  it("bozuk veri silinmez: karantina anahtarına yazılır, asıl anahtar silinir, bildirilir", async () => {
    const rust = sahteRust({ [TAURI_DEPO_ANAHTARI]: "{bozuk" });
    const sonuc = await createTauriTaskStore(() => SIMDI).load();
    const karantina = `${TAURI_DEPO_ANAHTARI}.karantina.${SIMDI}`;
    expect(sonuc).toEqual({ tasks: [], quarantine: { key: karantina, reason: "bozuk-json" } });
    expect(rust.dosyalar.get(karantina)).toBe("{bozuk");
    expect(rust.dosyalar.has(TAURI_DEPO_ANAHTARI)).toBe(false);
  });

  it("Rust komutu hata verirse çağırana fırlatılır", async () => {
    const cagir: Cagir = async () => {
      throw "gecersiz depo anahtari";
    };
    await expect(createTauriTaskStore(() => SIMDI, cagir).save([])).rejects.toBe(
      "gecersiz depo anahtari",
    );
  });

  it("anahtar yalnız Rust'ın kabul ettiği karakterlerden oluşur", () => {
    expect(TAURI_DEPO_ANAHTARI).toMatch(/^[A-Za-z0-9._-]{1,200}$/);
    expect(TAURI_DEPO_ANAHTARI).not.toContain("..");
  });
});

describe("createTauriGuncelleme", () => {
  const surum = (
    indir = vi.fn(async () => undefined),
  ): BulunanGuncelleme & { indir: typeof indir } => ({
    version: "1.2.0",
    downloadAndInstall: indir,
    indir,
  });

  it("yeni sürüm varsa abone olana hazır bildirir; uygula indirir, kurar, yeniden başlatır", async () => {
    const bulunan = surum();
    const sirali: string[] = [];
    bulunan.indir.mockImplementation(async () => void sirali.push("kur"));
    const yenidenBaslat = vi.fn(async () => void sirali.push("baslat"));
    const port = createTauriGuncelleme({ kontrol: async () => bulunan, yenidenBaslat });
    const durum = await new Promise((coz) => port.abone(coz));
    expect(durum).toEqual({ tur: "hazir", surum: "1.2.0" });
    await port.uygula();
    expect(sirali).toEqual(["kur", "baslat"]);
  });

  it("yeni sürüm yoksa yok; hiç bulunmadıysa uygula hiçbir şey yapmaz", async () => {
    const yenidenBaslat = vi.fn(async () => undefined);
    const port = createTauriGuncelleme({ kontrol: async () => null, yenidenBaslat });
    expect(await new Promise((coz) => port.abone(coz))).toEqual({ tur: "yok" });
    await port.uygula();
    expect(yenidenBaslat).not.toHaveBeenCalled();
  });

  it("kontrol hata verirse (ağ, imza) yok sayılır; uygulama çalışmaya devam eder", async () => {
    const port = createTauriGuncelleme({
      kontrol: async () => {
        throw new Error("ag yok");
      },
      yenidenBaslat: async () => undefined,
    });
    expect(await new Promise((coz) => port.abone(coz))).toEqual({ tur: "yok" });
  });

  it("kontrol bir kez yapılır; abonelikten çıkana bildirim gitmez", async () => {
    const kontrol = vi.fn(async () => null);
    const port = createTauriGuncelleme({ kontrol, yenidenBaslat: async () => undefined });
    const ilk = vi.fn();
    const cik = port.abone(ilk);
    cik();
    await new Promise((coz) => port.abone(coz));
    expect(kontrol).toHaveBeenCalledTimes(1);
    expect(ilk).not.toHaveBeenCalled();
  });
});
