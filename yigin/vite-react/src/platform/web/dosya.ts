import type { DosyaPortu, DosyaSonucu } from "../../features/tasks/portlar.ts";

interface YazilabilirDosya {
  write(metin: string): Promise<void>;
  close(): Promise<void>;
}

interface DosyaTutamagi {
  createWritable(): Promise<YazilabilirDosya>;
}

interface KaydetSecenegi {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}

/** File System Access `showSaveFilePicker` (yalnız Chromium ve güvenli bağlam) ve indirme yedeği. */
export interface DosyaOrtami {
  kaydetSecici: ((secenek: KaydetSecenegi) => Promise<DosyaTutamagi>) | undefined;
  indir: (dosyaAdi: string, metin: string) => void;
}

const iptalMi = (hata: unknown): boolean => hata instanceof Error && hata.name === "AbortError";

async function secilenDosyayaYaz(
  secici: NonNullable<DosyaOrtami["kaydetSecici"]>,
  dosyaAdi: string,
  metin: string,
): Promise<void> {
  const tutamak = await secici({
    suggestedName: dosyaAdi,
    types: [{ description: "JSON", accept: { "application/json": [".json"] } }],
  });
  const yazici = await tutamak.createWritable();
  await yazici.write(metin);
  await yazici.close();
}

/**
 * Önce File System Access ile kullanıcının seçtiği dosyaya yazar. Desteklenmiyorsa ya da seçici
 * hata verirse (izin, iframe) indirmeye düşer; kullanıcı vazgeçerse hiçbir şey yazılmaz.
 */
export function createWebDosyaPortu(ortam: DosyaOrtami): DosyaPortu {
  return {
    async kaydet(dosyaAdi, metin): Promise<DosyaSonucu> {
      if (ortam.kaydetSecici !== undefined) {
        try {
          await secilenDosyayaYaz(ortam.kaydetSecici, dosyaAdi, metin);
          return "kaydedildi";
        } catch (hata) {
          if (iptalMi(hata)) return "iptal";
        }
      }
      ortam.indir(dosyaAdi, metin);
      return "indirildi";
    },
  };
}

function tarayiciIndir(dosyaAdi: string, metin: string): void {
  const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
  const baglanti = document.createElement("a");
  baglanti.href = url;
  baglanti.download = dosyaAdi;
  baglanti.click();
  URL.revokeObjectURL(url);
}

/** Gerçek tarayıcı ortamı. */
export function tarayiciDosyaPortu(): DosyaPortu {
  const secici = (window as unknown as { showSaveFilePicker?: DosyaOrtami["kaydetSecici"] })
    .showSaveFilePicker;
  return createWebDosyaPortu({ kaydetSecici: secici?.bind(window), indir: tarayiciIndir });
}
