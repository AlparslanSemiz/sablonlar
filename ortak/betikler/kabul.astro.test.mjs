// Kabul testleri: astro-site iskeleti (paket A1). Yalnız dışarıdan görünen davranıştan ve şablon
// sözleşmesinden türetilir; makine durumuna bağlı değildir (repo yolu testin konumundan bulunur, yazılanlar
// mkdtemp altındadır, alt süreçlere zaman aşımı verilir). Üretilen ürünün kontrol görevi ve kapı kırma
// senaryoları kökteki `gorev.py kontrol` ile (betikler/gorev.py) ayrıca doğrulanır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const ASTRO = join(KOK, "yigin", "astro-site");
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const oku = (...p) => readFileSync(join(ASTRO, ...p), "utf8");
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-astro-"));
  GECICI.push(d);
  return d;
};
const kos = (komut, args, secenek = {}) => spawnSync(komut, args, { encoding: "utf8", timeout: 120_000, ...secenek });

// Jinja etiketlerini düşürüp JSON olarak okunabilir hale getirir (yalnız bağımlılık/betik denetimi için).
function jinjaSiyir(metin) {
  return metin.replace(/\{%-?[\s\S]*?-?%\}/g, "").replace(/\{\{[\s\S]*?\}\}/g, "300");
}
const paket = () => JSON.parse(jinjaSiyir(oku("package.json.jinja")));

test("astro: package.json tüm bağımlılık ve betikleri baştan taşır (kilit tek sefer)", () => {
  const p = paket();
  const hepsi = { ...p.dependencies, ...p.devDependencies };
  for (const ad of [
    "astro", "typescript", "@astrojs/check", "@biomejs/biome", "wrangler", "@cloudflare/vitest-plugin",
    "@cloudflare/workers-types", "vitest", "@vitest/coverage-istanbul", "@playwright/test", "@axe-core/playwright",
    "dependency-cruiser", "knip", "jscpd", "@stryker-mutator/core", "@stryker-mutator/vitest-runner", "lefthook",
  ])
    assert.ok(ad in hepsi, `bağımlılık yok: ${ad}`);
  assert.equal(hepsi["@biomejs/biome"], "2.6.8", "Biome tam sürüme sabit olmalı");
  assert.match(hepsi.jscpd, /^\d+\.\d+\.\d+$/, "jscpd tam sürüm olmalı");
  assert.match(hepsi.typescript, /^\^6\./, "TypeScript 6");
  for (const ad of ["kontrol", "kapi", "lint", "lint:duzelt", "tip", "sinir", "olu-kod", "uzunluk", "kopya", "test", "mutasyon", "build", "e2e", "dev"])
    assert.ok(ad in p.scripts, `betik yok: ${ad}`);
  assert.match(p.scripts.kontrol, /^node scripts\/kontrol\.ts kapi iz /, "kapı uyumu ilk adım, iz hemen ardından olmalı");
  assert.match(p.scripts.kontrol, / sinir\b/);
  assert.match(p.scripts.kontrol, / build test/, "SEO testi derlemeden sonra koşar");
  assert.match(p.scripts.sinir, /src worker/, "sınır kapısı hem src hem worker'ı tarar");
  assert.ok(!/eslint/i.test(JSON.stringify(p)), "ESLint var");
});

test("astro: package-lock.json.jinja package.json ile uyumlu, ad şablonlu, şablon ayracı yok", () => {
  const ham = oku("package-lock.json.jinja");
  assert.equal(ham.split("{{ ad }}").length - 1, 2, "kilitte ad yalnız iki yerde şablonlu olmalı");
  const kilit = JSON.parse(ham.replaceAll("{{ ad }}", "x"));
  assert.equal(kilit.lockfileVersion, 3);
  assert.ok(!/\{%|\{#|\{\{(?! ad }})/.test(ham), "kilitte beklenmeyen şablon ayracı");
  const p = paket();
  const kok = kilit.packages[""];
  assert.deepEqual(kok.dependencies, p.dependencies);
  assert.deepEqual(kok.devDependencies, p.devDependencies);
});

test("astro: astro.config satır içi stil ve data: URL'yi kapatır; statik çıktı", () => {
  const c = oku("astro.config.mjs.jinja");
  assert.match(c, /inlineStylesheets:\s*"never"/);
  assert.match(c, /assetsInlineLimit:\s*0/);
  assert.match(c, /output:\s*"static"/);
  assert.match(c, /site\.config\.json/, "alan adı tek yapılandırmadan okunmalı");
});

test("astro: lighthouserc.json ve lychee.toml yalnız urun seviyesinde üretilir (koşullu dosya adı)", () => {
  const adlar = readdirSync(ASTRO);
  for (const dosya of ["lighthouserc.json", "lychee.toml"]) {
    assert.ok(!adlar.includes(dosya), `${dosya} koşulsuz üretiliyor`);
    const sablon = adlar.find((a) => a.includes(dosya));
    assert.ok(sablon, `${dosya} şablonu yok`);
    assert.match(sablon, /^\{%\s*if seviye == 'urun'\s*%\}.*\{%\s*endif\s*%\}\.jinja$/, `${dosya}: ad urun seviyesine bağlı değil`);
  }
  const lh = JSON.parse(readFileSync(join(ASTRO, adlar.find((a) => a.includes("lighthouserc.json"))), "utf8"));
  assert.ok(lh.ci.assert.assertions["categories:accessibility"], "Lighthouse erişilebilirlik bütçesi yok");
});

test("astro: ci.yml tüm checkout'larda fetch-depth 0; site-denetim ve e2e yalnız urun; deploy CF_ENABLED ile", () => {
  const ci = oku(".github", "workflows", "ci.yml.jinja");
  const checkouts = ci.split("actions/checkout@").slice(1);
  assert.ok(checkouts.length >= 1, "deploy checkout'u yok");
  for (const c of checkouts) assert.match(c.slice(0, 300), /fetch-depth:\s*0/, "checkout fetch-depth 0 değil");
  assert.match(ci, /site-denetim\.yml@\{\{ ci_surum \}\}/);
  assert.match(ci, /{%- if seviye == 'urun' %}\s*\n\s*\n\s*# Lighthouse/, "site-denetim urun seviyesine bağlı değil");
  assert.match(ci, /e2e: \{\{ 'true' if seviye == 'urun' else 'false' \}\}/);
  assert.match(ci, /CF_ENABLED/);
  assert.match(ci, /persist-credentials:\s*false/);
  assert.match(ci, /secrets\.CLOUDFLARE_API_TOKEN/);
});

test("astro: worker/core saf; içe aktarma yalnız göreli çekirdek dosyaları (testler hariç)", () => {
  const dizin = join(ASTRO, "worker", "core");
  const kaynaklar = readdirSync(dizin).filter((a) => a.endsWith(".ts") && !a.endsWith(".test.ts"));
  assert.ok(kaynaklar.length >= 1);
  for (const k of kaynaklar) {
    const m = readFileSync(join(dizin, k), "utf8");
    for (const [, hedef] of m.matchAll(/^\s*(?:import|export)[^;]*?from\s+["']([^"']+)["']/gm))
      assert.match(hedef, /^\.\/[\w-]+$/, `${k}: çekirdek dışına import: ${hedef}`);
    assert.ok(!/\b(fetch|process|require)\(/.test(m), `${k}: G/Ç çağrısı`);
  }
});

test("astro: sınır kuralları adlandırılmış; kir betiğindeki regex'ler gerçek kural adlarıyla eşleşir", () => {
  const cruiser = oku(".dependency-cruiser.cjs");
  const kurallar = [...cruiser.matchAll(/name:\s*"([a-z-]+)"/g)].map((m) => m[1]);
  for (const ad of ["worker-core-saf", "worker-sayfa-import-etmez", "sayfa-worker-import-etmez", "dongu-yok"])
    assert.ok(kurallar.includes(ad), `kural yok: ${ad}`);
  const liste = kos("python3", [join(KOK, "betikler", "kir", "astro-site.py"), "liste"]);
  assert.equal(liste.status, 0, liste.stderr);
  const satirlar = liste.stdout.split("\n").filter(Boolean).map((s) => s.split("|"));
  assert.ok(satirlar.some(([ad]) => ad.startsWith("yasak-import")), "yasak import kapısı yok");
  for (const [ad, komut, regex] of satirlar)
    if (komut === "npm run sinir" && ad.startsWith("yasak-import"))
      assert.ok(kurallar.includes(regex), `${ad}: regex gerçek kural adı değil: ${regex}`);
});

test("astro: kir betiği yasal yer tutucu, wrangler kimliği, e-posta, eşik ve kapsama kapılarını içerir", () => {
  const liste = kos("python3", [join(KOK, "betikler", "kir", "astro-site.py"), "liste"]).stdout;
  for (const ad of ["yasal-yer-tutucu", "wrangler-gercek-kimlik", "gercek-eposta", "esik-500", "sifir-modul", "yeni-bastirma", "kapsama-dusuk", "mimari-yer-tutucu"])
    assert.match(liste, new RegExp(`^${ad}\\|`, "m"), `kir senaryosu yok: ${ad}`);
  const betik = readFileSync(join(KOK, "betikler", "kir", "astro-site.py"), "utf8");
  assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.(com|net|org|de|edu|tr)\b/.test(betik), "kir betiğinde bütün e-posta deseni var");
});

test("astro: kombinasyon dosyaları kurgusal yasal örnek taşır; yer tutucu ve e-posta yok", () => {
  for (const sv of ["prototip", "urun"]) {
    const m = readFileSync(join(KOK, "betikler", "kombinasyonlar", `astro-site-${sv}.yml`), "utf8");
    assert.match(m, /^yigin: astro-site$/m);
    assert.match(m, new RegExp(`^seviye: ${sv}$`, "m"));
    assert.match(m, /^site_sorumlu: Kurgusal /m, "yasal sorumlu açıkça kurgusal olmalı");
    assert.match(m, /^site_adres: /m);
    const degerler = m.split("\n").filter((l) => !l.startsWith("#")).join("\n");
    assert.ok(!degerler.includes("‹") && !degerler.includes("@"), "yer tutucu ya da e-posta var");
    assert.match(m, /^alan_adi: [a-z0-9.-]+\.example\.com$/m, "alan adı example.com altında olmalı");
  }
});

// --- Üretim: copier ile gerçek render (yalnız astro-site dizini ve ortak/) ------------------------
function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(readFileSync(join(KOK, "copier.yml"), "utf8"));
  return ["uvx", `copier@${s[1]}`];
}
const SABLON = (() => {
  let d = null;
  return () => {
    if (d) return d;
    d = gecici();
    cpSync(join(KOK, "copier.yml"), join(d, "copier.yml"));
    cpSync(join(KOK, "ortak"), join(d, "ortak"), { recursive: true });
    cpSync(ASTRO, join(d, "yigin", "astro-site"), { recursive: true });
    return d;
  };
})();
function uret(seviye, ek = "") {
  const cikti = join(gecici(), "urun");
  const veri = join(gecici(), "veri.yml");
  writeFileSync(veri, `yigin: astro-site\nseviye: ${seviye}\n${ek}`);
  const [komut, ...arg] = copierKomutu();
  const r = kos(komut, [...arg, "copy", "--defaults", "--data-file", veri, SABLON(), cikti]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return cikti;
}
const mimari = (urun) => kos("python3", [join(urun, "scripts", "mimari_denetim.py"), "--repo", urun]);
const KURGUSAL = "site_sorumlu: Kurgusal Ornek Sirketi\nsite_adres: Ornek Sokak 1, 00000 Ornek Sehir, Ornekland\n";

test("astro üretimi: prototipte lighthouserc.json ve lychee.toml dosyası bile yok; urun'de var", () => {
  const proto = uret("prototip", KURGUSAL);
  for (const d of ["lighthouserc.json", "lychee.toml"]) assert.ok(!existsSync(join(proto, d)), `prototipte ${d} üretildi`);
  assert.ok(!readFileSync(join(proto, ".github", "workflows", "ci.yml"), "utf8").includes("site-denetim"));
  const urun = uret("urun", KURGUSAL);
  for (const d of ["lighthouserc.json", "lychee.toml"]) assert.ok(existsSync(join(urun, d)), `urun'de ${d} yok`);
  const ci = readFileSync(join(urun, ".github", "workflows", "ci.yml"), "utf8");
  assert.match(ci, /site-denetim\.yml@v\d+\.\d+\.\d+/);
  assert.ok(existsSync(join(urun, "stryker.config.json")) && existsSync(join(urun, "package-lock.json")));
  assert.match(readFileSync(join(urun, "lychee.toml"), "utf8"), /exclude = \['\^https:\/\/urun\\\.example\\\.com', '\^file:/);
});

test("astro üretimi: site.config.json geçerli JSON, tırnak/ters bölü kaçışlı; yer tutucu mimari_denetim'i kırar, doldurulunca yeşil", () => {
  const yer = uret("urun");
  const kirmizi = mimari(yer);
  assert.equal(kirmizi.status, 1, kirmizi.stdout);
  assert.match(kirmizi.stdout, /site\.config\.json yer tutucu içeriyor: ‹/);
  const yer_cfg = JSON.parse(readFileSync(join(yer, "site.config.json"), "utf8"));
  assert.match(yer_cfg.yasal.sorumlu, /^‹.+›$/);
  assert.equal(yer_cfg.anaDil, "en");
  const dolu = uret("urun", KURGUSAL);
  const yesil = mimari(dolu);
  assert.equal(yesil.status, 0, yesil.stdout);
  const tirnakli = uret("urun", 'site_sorumlu: \'Ornek "Ltd" \\ Sirketi\'\nsite_adres: Ornek Sokak 1\n');
  const cfg = JSON.parse(readFileSync(join(tirnakli, "site.config.json"), "utf8"));
  assert.equal(cfg.yasal.sorumlu, 'Ornek "Ltd" \\ Sirketi');
  assert.equal(cfg.diller.join(), "tr,en,de");
});

test("astro üretimi: üretilen AGENTS.md ile CLAUDE.md aynı; eşik sayıları esikler.toml'dan", () => {
  const urun = uret("urun", KURGUSAL);
  assert.equal(readFileSync(join(urun, "AGENTS.md"), "utf8"), readFileSync(join(urun, "CLAUDE.md"), "utf8"));
  const pj = JSON.parse(readFileSync(join(urun, "package.json"), "utf8"));
  assert.match(pj.scripts.uzunluk, /--sinir 300 && .*--sinir 300/);
  assert.match(pj.scripts.kontrol, / olu-kod\b/, "urun'de knip kontrol zincirinde");
  const proto = JSON.parse(readFileSync(join(uret("prototip", KURGUSAL), "package.json"), "utf8"));
  assert.ok(!/olu-kod/.test(proto.scripts.kontrol), "prototipte knip kontrol zincirinde değil");
  assert.ok(!/--coverage/.test(proto.scripts.test) && /--coverage/.test(pj.scripts.test));
});
