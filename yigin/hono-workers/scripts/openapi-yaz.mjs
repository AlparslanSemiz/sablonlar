// OpenAPI anlık görüntüsü: çalışan uygulamanın /openapi.json çıktısını docs/openapi.json'a yazar
// (anahtarlar özyinelemeli sıralı, 2 boşluk, sonda satır sonu). Sözleşmeyi bilerek değiştirdikten
// sonra `npm run openapi:yaz`; src/openapi.test.ts dosya ile uygulamanın ayrışmasında kırılır.
// Node'un tür soyma özelliğiyle src/index.ts doğrudan içe alınır (Node >= 22.18); uzantısız
// göreli içe aktarımlar için aşağıdaki küçük çözümleyici .ts ekler. wrangler ya da ağ gerekmez.
import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HEDEF = resolve(KOK, "docs", "openapi.json");

const COZUMLEYICI = `export async function resolve(belirtec, baglam, sonraki) {
  try {
    return await sonraki(belirtec, baglam);
  } catch (hata) {
    if (hata.code === "ERR_MODULE_NOT_FOUND" && belirtec.startsWith(".")) {
      return sonraki(belirtec + ".ts", baglam);
    }
    throw hata;
  }
}`;

/** Anahtarları özyinelemeli sıralar; dizilerin sırası korunur. */
export function sirala(deger) {
  if (Array.isArray(deger)) return deger.map(sirala);
  if (deger === null || typeof deger !== "object") return deger;
  return Object.fromEntries(
    Object.keys(deger)
      .sort()
      .map((anahtar) => [anahtar, sirala(deger[anahtar])]),
  );
}

export function metne(belge) {
  return `${JSON.stringify(sirala(belge), null, 2)}\n`;
}

async function belgeyiAl() {
  register(`data:text/javascript,${encodeURIComponent(COZUMLEYICI)}`);
  const { default: uygulama } = await import(pathToFileURL(resolve(KOK, "src", "index.ts")).href);
  const yanit = await uygulama.request(
    "/openapi.json",
    {},
    { ENVIRONMENT: "test", LOG_LEVEL: "error", DB: {} },
  );
  if (yanit.status !== 200) throw new Error(`/openapi.json ${yanit.status} döndü`);
  return yanit.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const metin = metne(await belgeyiAl());
  mkdirSync(dirname(HEDEF), { recursive: true });
  writeFileSync(HEDEF, metin);
  console.log(`openapi: docs/openapi.json yazıldı (${metin.split("\n").length - 1} satır)`);
}
