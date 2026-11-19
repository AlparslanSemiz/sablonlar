import { describe, expect, it, vi } from "vitest";
import { createWebDosyaPortu, type DosyaOrtami } from "./dosya.ts";

function ortam(secici: DosyaOrtami["kaydetSecici"]) {
  const indir = vi.fn<DosyaOrtami["indir"]>();
  return { indir, ortam: { kaydetSecici: secici, indir } satisfies DosyaOrtami };
}

const hataAdi = (ad: string) => Object.assign(new Error(ad), { name: ad });

describe("createWebDosyaPortu", () => {
  it("File System Access varsa seçilen dosyaya yazar ve indirmez", async () => {
    const yazilan: string[] = [];
    const durum = { kapandi: false };
    const secici = vi.fn(async () => ({
      createWritable: async () => ({
        write: async (m: string) => void yazilan.push(m),
        close: async () => {
          durum.kapandi = true;
        },
      }),
    }));
    const { indir, ortam: o } = ortam(secici);
    expect(await createWebDosyaPortu(o).kaydet("yedek.json", "{}")).toBe("kaydedildi");
    expect(yazilan).toEqual(["{}"]);
    expect(durum.kapandi).toBe(true);
    expect(indir).not.toHaveBeenCalled();
    expect(secici).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "yedek.json" }));
  });

  it("kullanıcı vazgeçerse (AbortError) iptal döner, indirme başlamaz", async () => {
    const { indir, ortam: o } = ortam(async () => {
      throw hataAdi("AbortError");
    });
    expect(await createWebDosyaPortu(o).kaydet("yedek.json", "{}")).toBe("iptal");
    expect(indir).not.toHaveBeenCalled();
  });

  it("seçici başka hata verirse (izin, iframe) indirmeye düşer", async () => {
    const { indir, ortam: o } = ortam(async () => {
      throw hataAdi("SecurityError");
    });
    expect(await createWebDosyaPortu(o).kaydet("yedek.json", "{}")).toBe("indirildi");
    expect(indir).toHaveBeenCalledWith("yedek.json", "{}");
  });

  it("yazma ortasında hata olursa indirmeye düşer (veri kaybolmaz)", async () => {
    const { indir, ortam: o } = ortam(async () => ({
      createWritable: async () => ({
        write: async () => {
          throw hataAdi("NotAllowedError");
        },
        close: async () => undefined,
      }),
    }));
    expect(await createWebDosyaPortu(o).kaydet("yedek.json", "abc")).toBe("indirildi");
    expect(indir).toHaveBeenCalledWith("yedek.json", "abc");
  });

  it("File System Access yoksa doğrudan indirir", async () => {
    const { indir, ortam: o } = ortam(undefined);
    expect(await createWebDosyaPortu(o).kaydet("yedek.json", "{}")).toBe("indirildi");
    expect(indir).toHaveBeenCalledTimes(1);
  });
});
