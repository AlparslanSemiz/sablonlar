// Kapı: Worker paketinin gzip boyutu bütçeyi (--sinir, kB) aşmamalı.
// Kullanım: node scripts/worker-boyutu.mjs --sinir 200 [--env production] [--dizin .wrangler/kuru]
//           node scripts/worker-boyutu.mjs --sinir 200 --dosya <paket.js>   (wrangler çalıştırmadan ölç)
// Paket `wrangler deploy --dry-run --outdir` çıktısıdır: ağ, hesap ve token gerekmez (ağsız
// ortamda doğrulandı, docs/adr). kB = 1000 bayt; gzip düzeyi öntanımlıdır (zlib 6).
// Bu dosya ortak/ altında tek kaynaktır; ürünlere copier ile gelir, elle düzenlenmez.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

/** Baytı kB'ye (1000 bayt) çevirir, bir ondalıkla. */
export const kbOlarak = (bayt) => Math.round(bayt / 100) / 10;

export function gzipBayt(icerik) {
  return gzipSync(icerik).length;
}

/** Ölçülen boyutu bütçeyle karşılaştırır: { tamam, bayt, kb, sinir }. */
export function degerlendir(bayt, sinirKb) {
  return { tamam: bayt <= sinirKb * 1000, bayt, kb: kbOlarak(bayt), sinir: sinirKb };
}

export function argumanlar(argv) {
  const sonuc = { sinir: undefined, env: "production", dizin: ".wrangler/kuru", dosya: undefined };
  for (let i = 0; i < argv.length; i += 2) {
    const [ad, deger] = [argv[i], argv[i + 1]];
    if (deger === undefined) throw new Error(`${ad} için değer yok`);
    if (ad === "--sinir") sonuc.sinir = Number(deger);
    else if (ad === "--env") sonuc.env = deger;
    else if (ad === "--dizin") sonuc.dizin = deger;
    else if (ad === "--dosya") sonuc.dosya = deger;
    else throw new Error(`bilinmeyen argüman: ${ad}`);
  }
  if (!Number.isInteger(sonuc.sinir) || sonuc.sinir < 1)
    throw new Error("--sinir (kB) pozitif tam sayı olmalı");
  return sonuc;
}

/** dry-run çıktı dizinindeki ana paketi (.js; .map ve README değil) bulur. */
export function paketDosyasi(dizin) {
  if (!existsSync(dizin)) throw new Error(`dry-run çıktı dizini yok: ${dizin}`);
  const adaylar = readdirSync(dizin).filter((a) => a.endsWith(".js") || a.endsWith(".mjs"));
  if (adaylar.length === 0) throw new Error(`dry-run çıktısında paket (.js) yok: ${dizin}`);
  return join(dizin, adaylar.includes("index.js") ? "index.js" : (adaylar[0] ?? ""));
}

function dryRun({ env, dizin }) {
  const sonuc = spawnSync(
    "npx",
    ["--no-install", "wrangler", "deploy", "--dry-run", "--outdir", dizin, "--env", env],
    { encoding: "utf8", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } },
  );
  if (sonuc.status !== 0) {
    throw new Error(
      `wrangler deploy --dry-run başarısız (${sonuc.status}):\n${sonuc.stderr}${sonuc.stdout}`,
    );
  }
}

/** Çıkış kodunu döndürür; yazıcı testte değiştirilebilir. */
export function calis(args, { yaz = console, calistir = dryRun } = {}) {
  let ayar;
  let yol;
  try {
    ayar = argumanlar(args);
    if (ayar.dosya === undefined) calistir(ayar);
    yol = ayar.dosya ?? paketDosyasi(ayar.dizin);
  } catch (hata) {
    yaz.error(`boyut kapısı: ${hata.message}`);
    return 2;
  }
  const d = degerlendir(gzipBayt(readFileSync(yol)), ayar.sinir);
  if (!d.tamam) {
    yaz.error(
      `boyut kapısı kırıldı: worker paketi ${d.kb} kB gzip > ${d.sinir} kB (worker_kb, ortak/esikler.toml). ` +
        "Bağımlılığı çıkar ya da tembel yükle; eşiği gevşetmek ADR ister.",
    );
    return 1;
  }
  yaz.log(`boyut: tamam (worker ${d.kb} kB gzip <= ${d.sinir} kB)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(calis(process.argv.slice(2)));
}
