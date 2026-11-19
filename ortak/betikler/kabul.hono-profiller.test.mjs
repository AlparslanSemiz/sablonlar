// Kabul testi: hono-workers `zamanli` ve `llm` profilleri. Yalnız şablon kaynağına bakar (copier
// gerekmez, ağ yok); üretilmiş ürünün davranışı kökteki `gorev.py kontrol` ile (betikler/gorev.py)
// doğrulanır: hono-workers-urun-profiller.yml ve hono-workers-prototip-zamanli.yml kombinasyonları.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const HONO = join(KOK, "yigin", "hono-workers");
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});

const oku = (...p) => readFileSync(join(...p), "utf8");
const honoOku = (...p) => oku(HONO, ...p);
const Z = "src/features/{% if 'zamanli' in profiller %}zamanli{% endif %}";
const L = "src/features/{% if 'llm' in profiller %}llm{% endif %}";
const ZAMANLI_DOSYALAR = ["core.ts", "core.test.ts", "use-cases.ts", "d1-store.ts", "bildirim.ts", "routes.ts", "zamanli.test.ts"];
const LLM_DOSYALAR = ["core.ts", "core.test.ts", "use-cases.ts", "saglayici-http.ts", "d1-butce.ts", "istemler.ts", "sema.ts", "llm.test.ts", "eval.test.ts"];

function gecici() {
  const d = mkdtempSync(join(tmpdir(), "hono-profil-"));
  GECICI.push(d);
  return d;
}
function kirListesi(betik, cevaplar) {
  const d = gecici();
  writeFileSync(join(d, ".copier-answers.yml"), cevaplar);
  const r = spawnSync("python3", [join(KOK, "betikler", "kir", betik), "liste", d], { encoding: "utf8", timeout: 30_000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split("\n").filter(Boolean);
}
const taban = "_commit: v0.0.1\nyigin: hono-workers\nseviye: urun\nad: urun\n";

test("copier.yml: hono-workers profilleri zamanli ve llm; yığın dışı profil validator ile reddedilir", () => {
  const y = oku(KOK, "copier.yml");
  assert.match(y, /'hono-workers': \{'zamanli': 'zamanli', 'llm': 'llm'(, 'veritabani': 'veritabani')?\}/);
  assert.match(y, /Profil '\{\{ p \}\}' \{\{ yigin \}\} yığınında yok/);
  assert.match(y, /esik_llm_eval/);
});

test("koşullu dosyalar: profil kodu, göçler, eval seti, ADR'ler yalnız ilgili profilde üretilir (ad içinde koşul)", () => {
  for (const d of ZAMANLI_DOSYALAR) assert.ok(existsSync(join(HONO, Z, d)), `zamanli/${d} yok`);
  for (const d of LLM_DOSYALAR) assert.ok(existsSync(join(HONO, L, d)), `llm/${d} yok`);
  for (const yol of [
    "migrations/{% if 'zamanli' in profiller %}0004_create_zamanli_isler.sql{% endif %}",
    "migrations/{% if 'llm' in profiller %}0005_create_llm_kullanim.sql{% endif %}",
    "evals/{% if 'llm' in profiller %}ozet.jsonl{% endif %}",
    "docs/adr/{% if 'zamanli' in profiller %}0008-zamanli-isler.md{% endif %}.jinja",
    "docs/adr/{% if 'llm' in profiller %}0009-llm-katmani.md{% endif %}.jinja",
  ]) assert.ok(existsSync(join(HONO, yol)), `${yol} yok`);
  // Profilden bağımsız dosyalar koşulsuz kalır (varsayılan ürün değişmez).
  assert.ok(existsSync(join(HONO, "src/features/links/core.ts")));
});

// veritabani profili bağımlılık ekler (drizzle-orm); onun koşullu blokları atılınca profilsiz ürün kalır.
const VT = "\\{% if 'veritabani' in profiller %\\}";
const ICERIK = "((?:(?!\\{%)[\\s\\S])*?)";
const veritabanisiz = (s) =>
  s
    .replace(new RegExp(`${VT}${ICERIK}\\{% endif %\\}`, "g"), "")
    .replace(new RegExp(`${VT}${ICERIK}\\{% else %\\}${ICERIK}\\{% endif %\\}`, "g"), "$2");

test("yeni npm bağımlılığı yok: package.json.jinja bağımlılıkları kilit dosyasının kökündekilerle aynı", () => {
  const sablon = veritabanisiz(honoOku("package.json.jinja")).replace(/\{%.*?%\}/g, "").replace(/\{\{.*?\}\}/g, "x");
  const paket = JSON.parse(sablon);
  const kilit = JSON.parse(veritabanisiz(honoOku("package-lock.json.jinja"))).packages[""];
  assert.deepEqual(Object.keys(paket.dependencies).sort(), Object.keys(kilit.dependencies).sort());
  assert.deepEqual(Object.keys(paket.devDependencies).sort(), Object.keys(kilit.devDependencies).sort());
  assert.deepEqual(Object.keys(paket.dependencies).sort(), ["@hono/zod-openapi", "hono", "zod"]);
});

test("npm betikleri: llm profilinde eval kontrol içinde ve ayrı proje; test eval'i iki kez koşmaz", () => {
  const p = honoOku("package.json.jinja");
  assert.match(p, /\{% if 'llm' in profiller %\} eval\{% endif %\} test boyut/);
  assert.match(p, /"eval": "vitest run --project eval"/);
  assert.match(p, /vitest run\{% if 'llm' in profiller %\} --project birim --project kenar/);
  const v = honoOku("vitest.config.ts.jinja");
  assert.match(v, /LLM_EVAL_ESIK: "\{\{ esik_llm_eval \}\}"/, "eval eşiği esikler.toml'dan (esik_llm_eval) gelmeli");
  assert.doesNotMatch(v, /LLM_EVAL_ESIK: "\d+"/);
  assert.match(v, /src\/features\/zamanli\/zamanli\.test\.ts/);
  assert.match(v, /src\/features\/llm\/llm\.test\.ts/);
});

test("zamanli: scheduled işleyicisi, cron'lar, göç ve gelen webhook sır doğrulaması", () => {
  const index = honoOku("src/index.ts.jinja");
  assert.match(index, /\{%- if 'zamanli' in profiller %\}[\s\S]*Object\.assign\(app, \{ scheduled \}\)/);
  assert.match(index, /else %\}\s*export default app;/);
  const w = honoOku("wrangler.jsonc.jinja");
  assert.match(w, /"triggers": \{ "crons": \["0 6 \* \* \*"\] \}/);
  assert.match(w, /hesap başına en çok 5 cron/);
  const core = honoOku(Z, "core.ts");
  assert.match(core, /cron: "0 6 \* \* \*"/);
  assert.match(core, /isAnahtari/);
  assert.match(honoOku(Z, "routes.ts"), /sirEsit\(c\.req\.header\(SIR_BASLIGI\)/);
  assert.match(honoOku(Z, "routes.ts"), /x-telegram-bot-api-secret-token/);
  const go = honoOku("migrations/{% if 'zamanli' in profiller %}0004_create_zamanli_isler.sql{% endif %}");
  assert.match(go, /CREATE TABLE zamanli_isler/);
  assert.match(go, /anahtar TEXT PRIMARY KEY/);
  assert.match(honoOku(Z, "d1-store.ts"), /ON CONFLICT\(anahtar\) DO UPDATE/);
  assert.match(honoOku(Z, "bildirim.ts"), /api\.telegram\.org\/bot.*\/sendMessage/);
  assert.match(honoOku(Z, "bildirim.ts"), /content: mesaj/);
});

test("llm: bütçe çağrıdan önce atomik rezerve edilir, çıktı zod şemasıyla doğrulanır, anahtar yalnız başlıkta", () => {
  const uc = honoOku(L, "use-cases.ts");
  assert.ok(uc.indexOf("butce.rezerve") < uc.indexOf("saglayici.tamamla"), "rezervasyon sağlayıcı çağrısından önce olmalı");
  assert.match(honoOku(L, "d1-butce.ts"), /ON CONFLICT\(gun\) DO UPDATE[\s\S]*WHERE istek < \?3 AND token \+ \?2 <= \?4/);
  assert.match(honoOku(L, "sema.ts"), /from "zod"/);
  assert.match(honoOku(L, "saglayici-http.ts"), /authorization: `Bearer \$\{ayar\.apiKey\}`/);
  assert.match(honoOku("migrations/{% if 'llm' in profiller %}0005_create_llm_kullanim.sql{% endif %}"), /CREATE TABLE llm_kullanim/);
  const env = honoOku("src/env.ts.jinja");
  for (const ad of ["LLM_API_KEY", "LLM_GUNLUK_ISTEK", "LLM_GUNLUK_TOKEN", "LLM_MAKS_CIKTI_TOKEN"]) assert.match(env, new RegExp(ad));
  assert.doesNotMatch(honoOku("wrangler.jsonc.jinja"), /LLM_API_KEY"\s*:/, "anahtar wrangler vars'ına yazılmaz");
});

test("çekirdek saflığı: core/use-cases'te fetch, hono, D1, ortam değişkeni ve sağlayıcı anahtarı yok", () => {
  for (const [dizin, dosyalar] of [[Z, ["core.ts", "use-cases.ts"]], [L, ["core.ts", "use-cases.ts", "istemler.ts", "sema.ts"]]]) {
    for (const d of dosyalar) {
      const kod = honoOku(dizin, d);
      assert.doesNotMatch(kod, /\bfetch\(|from "hono|D1Database|process\.env|LLM_API_KEY|TELEGRAM_BOT_TOKEN/, `${dizin}/${d} saf değil`);
    }
  }
  const dc = honoOku(".dependency-cruiser.cjs");
  assert.match(dc, /cekirdek-ag-adaptorlerini-import-etmez/);
  assert.match(dc, /\/d1-\[a-z-\]\+\\\\\.ts\$/);
});

test("eval seti: en az 10 kayıt, her satır geçerli JSON, kayıtlı yanıt JSON, beklenen alanlar tam", () => {
  const satirlar = honoOku("evals/{% if 'llm' in profiller %}ozet.jsonl{% endif %}").split("\n").filter((s) => s.trim());
  assert.ok(satirlar.length >= 10, `eval seti küçük: ${satirlar.length}`);
  const idler = new Set();
  for (const s of satirlar) {
    const k = JSON.parse(s);
    assert.ok(k.id && k.girdi && k.yanit && Array.isArray(k.beklenen?.etiketler) && Number.isInteger(k.beklenen?.ozet_en_cok), `kayıt eksik: ${s}`);
    JSON.parse(k.yanit);
    assert.ok(!idler.has(k.id), `yinelenen id: ${k.id}`);
    idler.add(k.id);
  }
});

test(".dev.vars.example: profil sırları yalnız ad taşır (değer yok); sır benzeri değer hiçbir yerde yok", () => {
  const ornek = honoOku(".dev.vars.example.jinja");
  for (const ad of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TELEGRAM_WEBHOOK_SECRET", "DISCORD_WEBHOOK_URL", "LLM_API_KEY"]) {
    assert.match(ornek, new RegExp(`^${ad}=$`, "m"), `${ad}= (boş değer) yok`);
  }
  const taranacak = [
    ".dev.vars.example.jinja", "wrangler.jsonc.jinja", "README.md.jinja",
    ...ZAMANLI_DOSYALAR.map((d) => `${Z}/${d}`), ...LLM_DOSYALAR.map((d) => `${L}/${d}`),
  ];
  for (const d of taranacak) {
    const metin = honoOku(d);
    assert.doesNotMatch(metin, /\bsk-[A-Za-z0-9]{20,}/, `${d}: anahtar benzeri değer`);
    assert.doesNotMatch(metin, /\bbot\d{6,}:[A-Za-z0-9_-]{20,}/, `${d}: Telegram belirteci benzeri değer`);
    assert.doesNotMatch(metin, /discord(app)?\.com\/api\/webhooks\/\d{10,}/, `${d}: gerçek Discord webhook adresi`);
  }
});

test("belgeler: CPU sınırı ve hesap başına 5 cron notu README ve ADR'de; MIMARI ve ADR'ler profile bağlı", () => {
  const adr = honoOku("docs/adr/{% if 'zamanli' in profiller %}0008-zamanli-isler.md{% endif %}.jinja");
  assert.match(adr, /CPU sınırı notu/);
  assert.match(adr, /Hesap başına 5 cron/);
  assert.match(adr, /^Durum: /m);
  const readme = honoOku("README.md.jinja");
  assert.match(readme, /Hesap başına 5 cron/);
  assert.match(readme, /CPU sınırı/);
  for (const sir of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "DISCORD_WEBHOOK_URL", "LLM_API_KEY"]) assert.match(readme, new RegExp(sir));
  const llmAdr = honoOku("docs/adr/{% if 'llm' in profiller %}0009-llm-katmani.md{% endif %}.jinja");
  assert.match(llmAdr, /Sert bütçe kesici/);
  assert.match(honoOku("docs/MIMARI.md.jinja"), /'zamanli' in profiller/);
  assert.match(honoOku("docs/MIMARI.md.jinja"), /'llm' in profiller/);
});

test("kir eklentileri: profil seçili değilse liste boş; seçiliyse beklenen senaryolar (regex'li)", () => {
  for (const [betik, profil, beklenen] of [
    ["hono-workers.zamanli.py", "zamanli", ["zamanli-idempotency", "zamanli-core-platform"]],
    ["hono-workers.llm.py", "llm", ["llm-butce-kesici", "llm-eval-esigi", "llm-sema"]],
  ]) {
    assert.deepEqual(kirListesi(betik, `${taban}profiller: []\n`), [], `${betik}: profil yokken boş olmalı`);
    assert.deepEqual(kirListesi(betik, `${taban}moduller:\n- ${profil}\n`), [], `${betik}: yalnız profiller anahtarına bakmalı`);
    // answers listesi girintili de olabilir (biçimleyiciler `  - öğe` yazar).
    assert.ok(kirListesi(betik, `${taban}profiller:\n  - ${profil}\n`).length >= 3, `${betik}: girintili liste tanınmadı`);
    const satirlar = kirListesi(betik, `${taban}profiller:\n- ${profil}\n`);
    const adlar = satirlar.map((s) => s.split("|")[0]);
    for (const b of beklenen) assert.ok(adlar.includes(b), `${betik}: ${b} yok`);
    for (const s of satirlar) assert.equal(s.split("|").filter(Boolean).length, 3, `${betik}: ad|komut|regex değil: ${s}`);
    assert.ok(statSync(join(KOK, "betikler", "kir", betik)).mode & 0o100, `${betik} çalıştırılabilir değil`);
  }
});

test("kombinasyonlar: urun [zamanli, llm] ve prototip [zamanli] dosyaları", () => {
  const urun = oku(KOK, "betikler/kombinasyonlar/hono-workers-urun-profiller.yml");
  assert.match(urun, /^yigin: hono-workers$/m);
  assert.match(urun, /^seviye: urun$/m);
  assert.match(urun, /^ {2}- zamanli$/m);
  assert.match(urun, /^ {2}- llm$/m);
  const proto = oku(KOK, "betikler/kombinasyonlar/hono-workers-prototip-zamanli.yml");
  assert.match(proto, /^seviye: prototip$/m);
  assert.match(proto, /^ {2}- zamanli$/m);
  assert.doesNotMatch(proto, /- llm/);
});
