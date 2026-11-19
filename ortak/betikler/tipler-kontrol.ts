// Worker tip kayması kapısı (K36: satır içi shell yerine TS; Node 24 derlemesiz koşar).
// worker-configuration.d.ts `npm run tipler` ile yeniden üretilir ve öncekiyle bayt bayt karşılaştırılır
// (git gerektirmez). Farklıysa ya da üretim başarısızsa eski dosya geri konur ve çıkış 1.
// Kullanım (package.json "tipler:kontrol"): node scripts/tipler-kontrol.ts
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const DOSYA = "worker-configuration.d.ts";
const once = readFileSync(DOSYA);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const uretim = spawnSync(npm, ["run", "--silent", "tipler"], {
  stdio: ["ignore", "ignore", "inherit"],
});
const sonra = readFileSync(DOSYA);
if (uretim.status !== 0) {
  writeFileSync(DOSYA, once);
  process.exit(1);
}
if (!once.equals(sonra)) {
  writeFileSync(DOSYA, once);
  process.stderr.write(
    `${DOSYA} eski (wrangler.jsonc değişti): npm run tipler ile yeniden üret ve commit et\n`,
  );
  process.exit(1);
}
