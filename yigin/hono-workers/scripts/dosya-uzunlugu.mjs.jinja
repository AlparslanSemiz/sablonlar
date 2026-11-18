// Kapı: kaynak dosyalar en çok 300 satır olabilir (test dosyaları hariç).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SINIR = 300;
const kok = "src";

function* dosyalar(dizin) {
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) yield* dosyalar(yol);
    else if (yol.endsWith(".ts") && !yol.endsWith(".test.ts")) yield yol;
  }
}

const ihlaller = [];
for (const yol of dosyalar(kok)) {
  const satir = readFileSync(yol, "utf8").split("\n").length;
  if (satir > SINIR) ihlaller.push(`${yol}: ${satir} satır (sınır ${SINIR})`);
}

if (ihlaller.length > 0) {
  console.error(`Dosya uzunluğu kapısı kırıldı:\n${ihlaller.join("\n")}`);
  process.exit(1);
}
console.log("dosya uzunluğu: tamam");
