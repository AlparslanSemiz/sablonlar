// CLI: node cli.ts [--kok .iz] kontrol --kosu <id> --gerekli a,b | defter-dogrula [yol]
// Çıktı ve çıkış kodları Python `python -m iz` ile aynıdır (koken yalnız Python'da).
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dogrula } from "./defter.ts";
import { eksikAdimlar } from "./kontrol.ts";

export interface Cikti {
  out: (s: string) => void;
  err: (s: string) => void;
}

const varsayilan: Cikti = {
  out: (s) => void process.stdout.write(s),
  err: (s) => void process.stderr.write(s),
};

function kullanim(c: Cikti, mesaj: string): number {
  c.err("kullanım: iz [--kok KOK] {kontrol,defter-dogrula} ...\n" + `iz: hata: ${mesaj}\n`);
  return 2;
}

function secenek(arg: string[], ad: string): string | undefined {
  const i = arg.indexOf(ad);
  return i >= 0 ? arg[i + 1] : undefined;
}

export function main(argv: string[], c: Cikti = varsayilan): number {
  let kok = ".iz";
  let i = 0;
  if (argv[0] === "--kok") {
    if (argv[1] === undefined) return kullanim(c, "argument --kok: beklenen bir değer");
    kok = argv[1];
    i = 2;
  }
  const komut = argv[i];
  const arg = argv.slice(i + 1);
  if (komut === "kontrol") {
    const kosu = secenek(arg, "--kosu");
    const gerekli = secenek(arg, "--gerekli");
    if (kosu === undefined || gerekli === undefined) return kullanim(c, "gerekli argümanlar: --kosu, --gerekli");
    const eksik = eksikAdimlar(kok, kosu, gerekli.split(",").filter((x) => x !== ""));
    if (eksik.length) {
      c.err("eksik adım: " + eksik.join(", ") + "\n");
      return 1;
    }
    c.out("tamam\n");
    return 0;
  }
  if (komut === "defter-dogrula") {
    const hatalar = dogrula(arg[0] ?? "iz/defter.jsonl");
    for (const h of hatalar) c.err(h + "\n");
    return hatalar.length ? 1 : 0;
  }
  return kullanim(c, komut === undefined ? "komut gerekli" : `bilinmeyen komut: ${komut}`);
}

function dogrudanCalisiyor(): boolean {
  const a = process.argv[1];
  if (a === undefined) return false;
  try {
    return realpathSync(a) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (dogrudanCalisiyor()) process.exitCode = main(process.argv.slice(2));
