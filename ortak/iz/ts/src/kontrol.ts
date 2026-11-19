// Koşu günlüğünde gerekli adımların "tamam" kaydı var mı (Python: kontrol.eksik_adimlar).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function eksikAdimlar(kok: string, kosu: string, gerekli: string[]): string[] {
  const p = join(kok, "kosular", `${kosu}.jsonl`);
  const tamam = new Set<string>();
  if (existsSync(p)) {
    for (const s of readFileSync(p, "utf8").split(/\r?\n/)) {
      if (s.trim() === "") continue;
      const k = JSON.parse(s) as { ad: string; sonuc: string };
      if (k.sonuc === "tamam") tamam.add(k.ad);
    }
  }
  return gerekli.filter((g) => !tamam.has(g));
}
