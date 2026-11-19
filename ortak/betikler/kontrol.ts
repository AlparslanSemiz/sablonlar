// Kontrol görevi (K37): kapıları sırayla `npm run <kapı>` ile koşar; her kapı iz adım günlüğüne
// (.iz/kosular/<koşu>.jsonl) yazılır, ilk kırmızıda durur, sonda kayıtsız adım varsa kırmızı.
// Kullanım (package.json "kontrol"): node scripts/kontrol.ts <kapı> [<kapı> ...]
import { spawnSync } from "node:child_process";
import { kapilariKos } from "../iz/index.ts";

const kapilar = process.argv.slice(2);
if (kapilar.length === 0) {
  process.stderr.write("kullanım: node scripts/kontrol.ts <kapı> [<kapı> ...]\n");
  process.exit(2);
}

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const kos = (kapi: string): number =>
  spawnSync(npm, ["run", kapi], { stdio: "inherit" }).status ?? 1;

process.exitCode = await kapilariKos(kapilar, { kos, nitelikler: { gorev: "kontrol" } });
