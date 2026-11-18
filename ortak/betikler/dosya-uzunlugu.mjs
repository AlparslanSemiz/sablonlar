// Kapı: kaynak dosyalar en çok SINIR satır olabilir (test dosyaları hariç).
// Kullanım: node scripts/dosya-uzunlugu.mjs [--kok src] [--sinir 300] [--uzanti .ts,.tsx]
// Bu dosya ortak/ altında tek kaynaktır; ürünlere copier ile gelir, elle düzenlenmez.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const OLU_AD = new Set(["node_modules", ".git", "dist", "dist-tek", "coverage"]);

export function testDosyasiMi(yol) {
  return (
    /\.(test|spec)\.[a-z]+$/.test(yol) || yol.includes("/tests/") || yol.includes("/__tests__/")
  );
}

export function* dosyalar(dizin, uzantilar) {
  for (const ad of readdirSync(dizin).sort()) {
    if (OLU_AD.has(ad)) continue;
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) yield* dosyalar(yol, uzantilar);
    else if (uzantilar.some((u) => yol.endsWith(u)) && !testDosyasiMi(yol)) yield yol;
  }
}

export function satirSayisi(metin) {
  if (metin === "") return 0;
  const n = metin.split("\n").length;
  return metin.endsWith("\n") ? n - 1 : n;
}

export function ihlalleriBul({ kok, sinir, uzantilar }) {
  const ihlaller = [];
  let taranan = 0;
  for (const yol of dosyalar(kok, uzantilar)) {
    taranan += 1;
    const satir = satirSayisi(readFileSync(yol, "utf8"));
    if (satir > sinir) ihlaller.push(`${yol}: ${satir} satır (sınır ${sinir})`);
  }
  return { ihlaller, taranan };
}

export function argumanlar(argv) {
  const sonuc = { kok: "src", sinir: 300, uzantilar: [".ts", ".tsx"] };
  for (let i = 0; i < argv.length; i += 2) {
    const [ad, deger] = [argv[i], argv[i + 1]];
    if (deger === undefined) throw new Error(`${ad} için değer yok`);
    if (ad === "--kok") sonuc.kok = deger;
    else if (ad === "--sinir") sonuc.sinir = Number(deger);
    else if (ad === "--uzanti") sonuc.uzantilar = deger.split(",");
    else throw new Error(`bilinmeyen argüman: ${ad}`);
  }
  if (!Number.isInteger(sonuc.sinir) || sonuc.sinir < 1)
    throw new Error("--sinir pozitif tam sayı olmalı");
  return sonuc;
}

function main() {
  const ayar = argumanlar(process.argv.slice(2));
  const { ihlaller, taranan } = ihlalleriBul(ayar);
  if (taranan === 0) {
    console.error(
      `Dosya uzunluğu kapısı: ${ayar.kok} altında taranan dosya yok (sessiz yeşil kabul edilmez)`,
    );
    process.exit(1);
  }
  if (ihlaller.length > 0) {
    console.error(`Dosya uzunluğu kapısı kırıldı:\n${ihlaller.join("\n")}`);
    process.exit(1);
  }
  console.log(`dosya uzunluğu: tamam (${taranan} dosya, sınır ${ayar.sinir})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
