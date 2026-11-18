// Kapı: üretim dosyaları en çok 300 satır (kod-kalitesi.md). Test dosyaları ve üretilenler hariç.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 300;
const kokler = ["src", "scripts", "e2e"];

function* dosyalar(dir) {
  for (const ad of readdirSync(dir)) {
    const yol = join(dir, ad);
    if (statSync(yol).isDirectory()) yield* dosyalar(yol);
    else if (/\.(ts|tsx|mjs|css|json)$/.test(ad) && !/\.test\.tsx?$/.test(ad)) yield yol;
  }
}

const ihlaller = [];
for (const kok of kokler) {
  for (const yol of dosyalar(kok)) {
    const satir = readFileSync(yol, "utf8").split("\n").length;
    if (satir > LIMIT) ihlaller.push(`${yol}: ${satir} satır (en çok ${LIMIT})`);
  }
}
if (ihlaller.length > 0) {
  console.error(ihlaller.join("\n"));
  process.exit(1);
}
console.log(`dosya-boyu: tamam (en çok ${LIMIT} satır)`);
