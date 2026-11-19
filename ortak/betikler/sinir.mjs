// Kapı: dependency-cruiser sınır denetimi. İhlal varsa ya da taranan modül sayısı 0 ise çıkış 1.
// "0 modules cruised, no violations" sessiz yeşildir (TS 7 olayı); burada başarısızlıktır.
// error ihlalleri kuralın comment'iyle (düzeltme yönü) birlikte yazılır; warn ihlalleri listelenir ama kırmaz.
// Kullanım: node scripts/sinir.mjs [depcruise argümanları]   (öntanımlı: src --config .dependency-cruiser.cjs)
// Bu dosya ortak/ altında tek kaynaktır; ürünlere copier ile gelir, elle düzenlenmez.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const ONTANIMLI = ["src", "--config", ".dependency-cruiser.cjs"];

/** Kural adı -> comment (düzeltme yönü); çıktıdaki ruleSetUsed'dan (forbidden ve required). */
function yorumlar(ozet) {
  const kurallar = [...(ozet.ruleSetUsed?.forbidden ?? []), ...(ozet.ruleSetUsed?.required ?? [])];
  return new Map(kurallar.filter((k) => k?.name && k.comment).map((k) => [k.name, k.comment]));
}

/** Tek ihlal satırı: kural, kaynak -> hedef (modül kuralında yalnız modül) ve düzeltme yönü. */
function ihlalMesaji(v, yorum) {
  const yer = v.from === v.to ? v.from : `${v.from} -> ${v.to}`;
  const duzeltme = yorum.get(v.rule.name);
  return `${v.rule.name}: ${yer}${duzeltme ? `\n    ${duzeltme}` : ""}`;
}

/**
 * depcruise JSON çıktısını değerlendirir: { tamam, mesajlar, uyarilar, taranan, ihlal }.
 * Yalnız error düzeyi kırar; warn düzeyi `uyarilar`da listelenir ama kapıyı kırmaz.
 */
export function degerlendir(cikti) {
  const ozet = cikti?.summary;
  if (!ozet || typeof ozet.totalCruised !== "number" || !Array.isArray(ozet.violations)) {
    return {
      tamam: false,
      mesajlar: ["depcruise çıktısı beklenen biçimde değil (summary yok)"],
      uyarilar: [],
      taranan: 0,
      ihlal: 0,
    };
  }
  const mesajlar = [];
  const yorum = yorumlar(ozet);
  const hatalar = ozet.violations.filter((v) => v.rule?.severity === "error");
  for (const v of hatalar) mesajlar.push(ihlalMesaji(v, yorum));
  const uyarilar = ozet.violations
    .filter((v) => v.rule?.severity === "warn")
    .map((v) => ihlalMesaji(v, yorum));
  if (ozet.totalCruised === 0) {
    mesajlar.push(
      "taranan modül sayısı 0: kapı hiçbir şeyi denetlemiyor (yol, tsconfig ya da TS sürümünü kontrol et)",
    );
  }
  return {
    tamam: mesajlar.length === 0,
    mesajlar,
    uyarilar,
    taranan: ozet.totalCruised,
    ihlal: hatalar.length,
  };
}

function depcruiseCalistir(args) {
  return spawnSync("npx", ["--no-install", "depcruise", ...args, "--output-type", "json"], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** Çıkış kodunu döndürür; çalıştırıcı ve çıktı yazıcı testte değiştirilebilir. */
export function calis(args, { calistir = depcruiseCalistir, yaz = console } = {}) {
  const sonuc = calistir(args.length > 0 ? args : ONTANIMLI);
  let cikti;
  try {
    cikti = JSON.parse(sonuc.stdout ?? "");
  } catch {
    yaz.error(
      `sınır kapısı: depcruise JSON üretmedi (çıkış ${sonuc.status})\n${sonuc.stderr ?? ""}`,
    );
    return 1;
  }
  const d = degerlendir(cikti);
  if (d.uyarilar.length > 0) {
    yaz.log(`sınır uyarısı (kırmaz, ${d.uyarilar.length} adet):\n${d.uyarilar.join("\n")}`);
  }
  if (!d.tamam) {
    yaz.error(
      `sınır kapısı kırıldı (taranan modül ${d.taranan}, ihlal ${d.ihlal}):\n${d.mesajlar.join("\n")}`,
    );
    return 1;
  }
  yaz.log(`sınır: tamam (${d.taranan} modül tarandı, 0 ihlal)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(calis(process.argv.slice(2)));
}
