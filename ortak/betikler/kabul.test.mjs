// Kabul testleri: yalnız kabul ölçütlerinden ve dışarıdan görünen davranıştan türetilir.
// Makine durumuna bağlı değildir: repo yolu testin konumundan bulunur, yazılan her şey mkdtemp
// altındadır, alt süreçlere zaman aşımı verilir. 3 yığın x 2 seviye üretimi (ölçüt 2-6) kökteki
// `gorev.py kontrol` ile (betikler/gorev.py) ayrıca doğrulanır; burada statik/yapısal ölçütler var.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
// astro-site yığını yigin/ altına eklendiği anda bütün yığın döngülerine girer (var olmayan yığın
// için testler boşuna kırmızı olmaz). Stryker/mutasyon yalnız ilk üç yığındadır (MUTASYONLU).
const ASTRO = existsSync(join(KOK, "yigin", "astro-site")) ? ["astro-site"] : [];
const SSR = existsSync(join(KOK, "yigin", "hono-ssr")) ? ["hono-ssr"] : [];
const YIGINLAR = ["hono-workers", "python-cli", "vite-react", ...ASTRO, ...SSR];
const TS_YIGINLARI = ["hono-workers", "vite-react", ...ASTRO, ...SSR];
const MUTASYONLU = ["hono-workers", "python-cli", "vite-react", ...SSR];
const STRYKERLI = ["hono-workers", "vite-react", ...SSR];
const IS_AKISLARI = ["node-kontrol", "python-kontrol", "mutasyon", "denetim", "sir"];
const GECICI = [];

after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});

const yol = (...p) => join(KOK, ...p);
const oku = (...p) => readFileSync(yol(...p), "utf8");
// Şablon dosyası düz ya da .jinja olabilir.
function sablonDosyasi(...p) {
  for (const aday of [yol(...p), `${yol(...p)}.jinja`]) if (existsSync(aday)) return readFileSync(aday, "utf8");
  assert.fail(`dosya yok: ${p.join("/")}(.jinja)`);
}
function tumDosyalar(dizin, sonuc = []) {
  for (const ad of readdirSync(dizin)) {
    if ([".git", "node_modules", ".venv", "dist", "dist-tek", "coverage", "reports", ".wrangler", "__pycache__"].includes(ad)) continue;
    const y = join(dizin, ad);
    if (statSync(y).isDirectory()) tumDosyalar(y, sonuc);
    else sonuc.push(y);
  }
  return sonuc;
}
const metinMi = (y) => !/(package-lock\.json|uv\.lock|\.png|\.ico|\.woff2?)(\.jinja)?$/.test(y);
function kos(komut, args, secenek = {}) {
  return spawnSync(komut, args, { encoding: "utf8", timeout: 60_000, ...secenek });
}
function gecici() {
  const d = mkdtempSync(join(tmpdir(), "kabul-"));
  GECICI.push(d);
  return d;
}

// --- Ölçüt 1: copier.yml ---------------------------------------------------------------
test("1: copier.yml kökte; sürüm sabit, alt dizin ve bütün sorular var", () => {
  const y = oku("copier.yml");
  assert.match(y, /^_min_copier_version:\s*"?\d+\.\d+\.\d+/m);
  assert.match(y, /^_subdirectory:.*yigin/m);
  assert.match(y, /^_answers_file:\s*\.copier-answers\.yml/m);
  const sorular = ["yigin", "ad", "ozellik", "seviye", "deploy", "alan_adi", "ci_surum"];
  sorular.push("profiller", "moduller", "alt_alan", "masaustu", "site_sorumlu", "site_adres", "ana_dil");
  for (const soru of sorular) assert.match(y, new RegExp(`^${soru}:`, "m"), `soru yok: ${soru}`);
  for (const secenek of [...YIGINLAR, "astro-site", "prototip", "urun"]) assert.match(y, new RegExp(`\\b${secenek}\\b`));
  assert.match(y, /^ci_surum:\n[\s\S]*?default: v0\.4\.0$/m, "ci_surum öntanımı v0.4.0 değil");
  assert.match(y, /regex_search/, "ad için slug doğrulayıcı yok");
});

test("1: her yığında .copier-answers.yml üreten şablon dosyası var", () => {
  for (const yg of YIGINLAR) {
    const adlar = readdirSync(yol("yigin", yg)).filter((a) => a.includes("answers_file") || a === ".copier-answers.yml.jinja");
    assert.ok(adlar.length > 0, `${yg}: answers dosyası şablonu yok`);
  }
});

// --- Ölçüt 2: kök kontrol görevi (betikler/gorev.py) -----------------------------------
test("2: kök gorev.py kontrol görevi kombinasyon dizinindeki her dosyayı üretir ve dener", () => {
  const m = oku("betikler", "gorev.py");
  assert.match(m, /def kontrol\(/);
  assert.match(m, /kombinasyonlar/, "gorev.py kombinasyon dizinini okumuyor");
  assert.match(m, /--veri-dosyasi/);
  const kombinasyonKos = /def kombinasyon_kos[\s\S]*?(?=\ndef kontrol\()/.exec(m)?.[0] ?? "";
  assert.ok(kombinasyonKos && !/"--ad"|"--ozellik"/.test(kombinasyonKos), "kontrol görevinde elle ad/özellik kalmış (kombinasyon dosyasına taşınmalı)");
  assert.ok(existsSync(yol("betikler", "gorev.py")) && !existsSync(yol("Makefile")) && !existsSync(yol("betikler", "uret-ve-dene.sh")));
  const dosyalar = readdirSync(yol("betikler", "kombinasyonlar")).filter((a) => a.endsWith(".yml"));
  for (const yg of ["hono-workers", "python-cli", "vite-react"])
    for (const sv of ["prototip", "urun"]) assert.ok(dosyalar.includes(`${yg}-${sv}.yml`), `kombinasyon yok: ${yg}-${sv}`);
  const hono = readFileSync(yol("betikler", "kombinasyonlar", "hono-workers-urun.yml"), "utf8");
  assert.match(hono, /^ad: \S+/m, "varsayılandan farklı ad üretimi yok");
  assert.match(hono, /^ozellik: \S+/m, "varsayılandan farklı özellik üretimi yok");
});

test("2: gorev.py dene geçersiz yığın/seviyeyi üretime girmeden reddeder", () => {
  const betik = yol("betikler", "gorev.py");
  for (const args of [[], ["yok-yigin", "urun"], ["vite-react", "yok-seviye"], ["python-cli", "urun", "--veri-dosyasi", "yok.yml"]]) {
    const r = kos("python3", [betik, "dene", ...args], { cwd: gecici(), env: { ...process.env, COPIER: "false" } });
    assert.notEqual(r.status, 0, `argüman ${JSON.stringify(args)} reddedilmedi`);
  }
});

// --- Ölçüt 5: kapı kırma betikleri -----------------------------------------------------
test("5: her yığının kapı kırma listesi sınır, karmaşıklık ve sıfır-modül kapılarını içerir", () => {
  for (const yg of YIGINLAR) {
    // Ana kir betiği .sh (eski) ya da .py (K36: yeni betikler Python) olabilir.
    const py = yol("betikler", "kir", `${yg}.py`);
    const betik = existsSync(py) ? py : yol("betikler", "kir", `${yg}.sh`);
    assert.ok(existsSync(betik), `${yg}: kir betiği yok`);
    const r = kos(betik.endsWith(".py") ? "python3" : "bash", [betik, "liste"], { cwd: gecici() });
    assert.equal(r.status, 0, r.stderr);
    const satirlar = r.stdout.split("\n").filter(Boolean);
    assert.ok(satirlar.length >= 3, `${yg}: en az 3 kapı bekleniyordu`);
    for (const s of satirlar) assert.ok(s.split("|").length >= 3, `${yg}: ad|komut|regex değil: ${s}`);
    const ad = satirlar.map((s) => s.split("|")[0]).join("\n");
    assert.match(ad, /import/i, `${yg}: yasak import kapısı`);
    assert.match(ad, /karma[sş]ik/i, `${yg}: karmaşıklık kapısı`);
    assert.match(ad, /s[ıi]f[ıi]r|0-modul/i, `${yg}: 0 modül kapısı`);
  }
});

// --- Ölçüt 6: seviye ayrımı -------------------------------------------------------------
test("6: ürün ci.yml şablonlarında mutasyon/e2e/deploy işleri yalnız urun seviyesinde", () => {
  for (const yg of YIGINLAR) {
    const ci = sablonDosyasi("yigin", yg, ".github", "workflows", "ci.yml");
    assert.match(ci, /seviye == 'urun'/, `${yg}: ci.yml seviyeye bağlı değil`);
  }
  for (const yg of MUTASYONLU) assert.match(sablonDosyasi("yigin", yg, ".github", "workflows", "ci.yml"), /mutasyon/);
  const hono = sablonDosyasi("yigin", "hono-workers", ".github", "workflows", "ci.yml");
  assert.match(hono, /CF_ENABLED/, "hono deploy işi vars.CF_ENABLED ile atlanmıyor");
  assert.match(hono, /deploy/);
});

test("6: deploy=hayır ise python surum.yml üretilmez (dosya adı koşullu)", () => {
  const ad = readdirSync(yol("yigin", "python-cli", ".github", "workflows")).find((a) => a.includes("surum"));
  assert.ok(ad, "surum.yml şablonu yok");
  assert.match(ad, /\{%\s*if[^%]*deploy/);
});

test("6: seviye ADR'si şablonu seviyeyi ve kapı tablosunu yazar", () => {
  for (const yg of YIGINLAR) {
    const dizin = yol("yigin", yg, "docs", "adr");
    const adr = readdirSync(dizin).find((a) => /^0001-/.test(a));
    assert.ok(adr, `${yg}: 0001 ADR yok`);
    const m = readFileSync(join(dizin, adr), "utf8");
    assert.match(m, /seviye/i);
    assert.match(m, /\|.*\|/, `${yg}: kapı tablosu yok`);
  }
});

// --- Ölçüt 7: ortak/ tek kaynak --------------------------------------------------------
test("7: ortak/ gerekli parçaları içerir", () => {
  for (const f of ["gitleaks.env", ".nvmrc"]) assert.ok(existsSync(yol("ortak", f)), `ortak/${f} yok`);
  const adlar = readdirSync(yol("ortak"));
  assert.ok(adlar.some((a) => /^lefthook/.test(a)), "lefthook yok");
  assert.ok(adlar.some((a) => /^biome/.test(a)), "biome tabanı yok");
  assert.ok(adlar.some((a) => /^kurallar|AGENTS/.test(a)), "kural metni yok");
  const betikler = readdirSync(yol("ortak", "betikler"));
  assert.ok(betikler.includes("dosya-uzunlugu.mjs") && betikler.includes("sinir.mjs"));
  for (const ad of ["check_gates.py", "kapi_ts.py", "kapi_python.py", "mimari_denetim.py", "uzunluk.py"]) assert.ok(betikler.includes(ad), `ortak/betikler/${ad} yok`);
  assert.ok(existsSync(yol("ortak", "esikler.toml")) && existsSync(yol("ortak", "jscpd.json.jinja")), "esikler.toml ya da jscpd.json.jinja yok");
});

test("7: kural metni 11 kuralı ve eşikleri yazar", () => {
  const ad = readdirSync(yol("ortak")).find((a) => /^kurallar/.test(a));
  const m = readFileSync(yol("ortak", ad), "utf8");
  for (let i = 1; i <= 11; i++) assert.match(m, new RegExp(`^${i}\\. `, "m"), `kural ${i} yok`);
  // Eşikler değişken (esik_*) ya da düz sayı olarak yazılabilir.
  for (const [sayi, degisken] of [["300", "esik_dosya"], ["50", "esik_fonksiyon"], ["15", "esik_karmasiklik"], ["4", "esik_parametre"]])
    assert.ok(m.includes(sayi) || m.includes(degisken), `eşik ${sayi} yok`);
});

test("7: biome tabanı beş kuralı hata düzeyinde ve esikler.toml eşikleriyle taşır", () => {
  // Şablon, esikler.toml değerleriyle doldurulur (üretimin yaptığı işin aynısı).
  const esik = new Map(oku("ortak", "esikler.toml").split("\n").map((s) => /^([a-z_]+) = (\d+)$/.exec(s.trim())).filter(Boolean).map((e) => [e[1], e[2]]));
  const ad = { esik_karmasiklik: "bilissel_karmasiklik", esik_fonksiyon: "fonksiyon_satir", esik_parametre: "parametre", esik_ic_ice: "ic_ice_blok", esik_dosya: "dosya_satir" };
  const metin = oku("ortak", "biome.taban.json.jinja").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, d) => esik.get(ad[d]));
  const taban = JSON.parse(metin);
  const duzey = (k) => (typeof k === "string" ? k : k.level);
  const secenek = (k) => (typeof k === "string" ? {} : (k.options ?? {}));
  const r = taban.linter.rules;
  assert.equal(duzey(r.complexity.noExcessiveLinesPerFunction), "error");
  assert.equal(duzey(r.complexity.useMaxParams), "error");
  assert.equal(duzey(r.complexity.noExcessiveCognitiveComplexity), "error");
  assert.equal(duzey(r.style.noExcessiveLinesPerFile), "error");
  assert.equal(duzey(r.nursery.noExcessiveNestedBlocks), "error");
  assert.equal(secenek(r.complexity.noExcessiveLinesPerFunction).maxLines, 50);
  assert.equal(secenek(r.complexity.useMaxParams).max, 4);
  assert.equal(secenek(r.complexity.noExcessiveCognitiveComplexity).maxAllowedComplexity, 15);
  assert.equal(secenek(r.style.noExcessiveLinesPerFile).maxLines, 300);
  assert.equal(secenek(r.nursery.noExcessiveNestedBlocks).max, 3);
  const testOverride = taban.overrides.find((o) => o.includes.includes("**/*.test.ts"));
  assert.equal(testOverride.linter.rules.complexity.noExcessiveLinesPerFunction, "off");
  assert.equal(testOverride.linter.rules.style.noExcessiveLinesPerFile, "off");
  assert.equal(testOverride.linter.rules.complexity.useMaxParams, undefined, "test override yalnız uzunluk kurallarını kapatır");
});

test("7: yığınlarda ortak parçaların elle tutulan düz kopyası yok, jinja ortak/'tan include eder", () => {
  const ortakAdlar = ["dosya-uzunlugu.mjs", "sinir.mjs", ".nvmrc", "lefthook.yml", "gitleaks.env", "check_gates.py", "kapi_ts.py", "kapi_python.py", "mimari_denetim.py", "esikler.toml"];
  for (const yg of TS_YIGINLARI.concat("python-cli")) {
    const dosyalar = tumDosyalar(yol("yigin", yg));
    for (const d of dosyalar) {
      const ad = d.split("/").at(-1);
      assert.ok(!ortakAdlar.includes(ad), `${yg}: elle tutulan kopya: ${d}`);
    }
    const lefthook = dosyalar.find((d) => /lefthook\.yml\.jinja$/.test(d));
    assert.ok(lefthook, `${yg}: lefthook.yml.jinja yok`);
    assert.match(readFileSync(lefthook, "utf8"), /include\s+'ortak\//);
  }
  for (const yg of TS_YIGINLARI) {
    const dosyalar = tumDosyalar(yol("yigin", yg)).filter((d) => d.endsWith(".jinja"));
    const hepsi = dosyalar.map((d) => readFileSync(d, "utf8")).join("\n");
    assert.match(hepsi, /include\s+'ortak\/\.nvmrc'/, `${yg}: .nvmrc ortak'tan değil`);
    assert.match(hepsi, /include\s+'ortak\/biome\.taban\.json\.jinja'/, `${yg}: biome tabanı ortak'tan değil`);
    assert.match(hepsi, /include\s+'ortak\/betikler\/dosya-uzunlugu\.mjs'/);
    assert.match(hepsi, /include\s+'ortak\/betikler\/sinir\.mjs'/);
  }
  // Kapı uyumu ve mimari denetim betikleri ile eşik dosyası her yığında ortak/'tan gelir.
  for (const yg of YIGINLAR) {
    const hepsi = tumDosyalar(yol("yigin", yg)).filter((d) => d.endsWith(".jinja")).map((d) => readFileSync(d, "utf8")).join("\n");
    for (const ad of ["check_gates.py", "kapi_ts.py", "kapi_python.py", "mimari_denetim.py", "esikler.toml"])
      assert.ok(hepsi.includes(`include 'ortak/${ad === "esikler.toml" ? "" : "betikler/"}${ad}'`), `${yg}: ${ad} ortak'tan include edilmiyor`);
  }
});

test("7: dosya uzunluğu betiği 300 satır sınırında kırar (test dosyaları hariç)", () => {
  const proje = gecici();
  mkdirSync(join(proje, "src"));
  const satir = (n) => `${"// x\n".repeat(n)}`;
  writeFileSync(join(proje, "src", "tam.ts"), satir(300));
  writeFileSync(join(proje, "src", "buyuk.test.ts"), satir(400));
  const betik = yol("ortak", "betikler", "dosya-uzunlugu.mjs");
  const yesil = kos("node", [betik, "--kok", "src", "--uzanti", ".ts"], { cwd: proje });
  assert.equal(yesil.status, 0, yesil.stdout + yesil.stderr);
  writeFileSync(join(proje, "src", "uzun.ts"), satir(301));
  const kirmizi = kos("node", [betik, "--kok", "src", "--uzanti", ".ts"], { cwd: proje });
  assert.notEqual(kirmizi.status, 0);
  assert.match(kirmizi.stdout + kirmizi.stderr, /uzun\.ts/);
});

// --- Ölçüt 8: iş akışları --------------------------------------------------------------
test("8: kökte beş yeniden kullanılır iş akışı sabitlemelerle var", () => {
  for (const ad of IS_AKISLARI) {
    const m = oku(".github", "workflows", `${ad}.yml`);
    assert.match(m, /workflow_call:/, `${ad}: workflow_call yok`);
    assert.match(m, /runs-on:\s*ubuntu-24\.04/);
    assert.match(m, /timeout-minutes:\s*\d+/);
    assert.match(m, /persist-credentials:\s*false/);
    for (const [, kullan] of m.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
      const surum = kullan.split("@")[1] ?? "";
      assert.match(surum, /^[0-9a-f]{40}$/, `${ad}: SHA'ya sabit değil: ${kullan}`);
    }
  }
  assert.match(oku(".github", "workflows", "denetim.yml"), /npm audit --omit=dev/);
  assert.match(oku(".github", "workflows", "denetim.yml"), /pip-audit|scripts\.gorev denetim/);
});

test("8: ürün ci.yml şablonlarında @main yok; çağrılar etikete bağlı", () => {
  for (const yg of YIGINLAR) {
    const m = sablonDosyasi("yigin", yg, ".github", "workflows", "ci.yml");
    assert.ok(!/AlparslanSemiz\/sablonlar\/\S+@main/.test(m), `${yg}: @main`);
    assert.match(m, /AlparslanSemiz\/sablonlar\/\.github\/workflows\/\S+\.yml@\{\{\s*ci_surum\s*\}\}/);
  }
});

test("8: README ilk etiketin (v0.1.0) Alp tarafından atılacağını söyler", () => {
  assert.match(oku("README.md"), /v0\.1\.0/);
  assert.match(oku("README.md"), /etiket/i);
});

// --- Ölçüt 9: hizalama ------------------------------------------------------------------
test("9: üç yığında betik/görev adları aynı", () => {
  const adlar = ["kontrol", "kapi", "lint", "lint:duzelt", "tip", "sinir", "olu-kod", "uzunluk", "kopya", "test", "mutasyon"];
  for (const yg of TS_YIGINLARI) {
    const pj = sablonDosyasi("yigin", yg, "package.json");
    // astro-site'ta mutasyon (Stryker) yoktur.
    for (const ad of adlar.filter((a) => a !== "mutasyon" || STRYKERLI.includes(yg)))
      assert.match(pj, new RegExp(`"${ad}":`), `${yg}: npm betiği yok: ${ad}`);
  }
  const gorev = sablonDosyasi("yigin", "python-cli", "scripts", "gorev.py");
  for (const ad of adlar)
    assert.match(gorev, ad === "kontrol" ? /^KONTROL = /m : new RegExp(`^    "${ad}": `, "m"), `python-cli: görev yok: ${ad}`);
});

test("9: mutasyon eşiği 60'ta kırar (stryker break 60, python eşik betiği)", () => {
  for (const yg of STRYKERLI) {
    const s = sablonDosyasi("yigin", yg, "stryker.config.json");
    assert.match(s, /"break":\s*(60|\{\{\s*esik_mutasyon\s*\}\})/, `${yg}: stryker break 60 değil`);
  }
  const betikler = readdirSync(yol("yigin", "python-cli", "scripts"));
  assert.ok(betikler.some((b) => /mutasyon_esik/.test(b)), "python mutasyon eşik betiği yok");
  const testler = tumDosyalar(yol("yigin", "python-cli", "tests")).map((t) => t.split("/").at(-1));
  assert.ok(testler.some((t) => /esik|mutasyon|betikler/.test(t)), "eşik betiğinin birim testi yok");
});

test("9: gitleaks her yerde `gitleaks git`; action, protect ve detect yok", () => {
  const taranan = tumDosyalar(KOK).filter((d) => metinMi(d) && !/kabul\.test\.mjs$|tutarlilik\.test\.mjs$/.test(d));
  let gitKullanimi = 0;
  for (const d of taranan) {
    const m = readFileSync(d, "utf8");
    assert.ok(!/gitleaks\/gitleaks-action/.test(m), `${d}: gitleaks-action`);
    assert.ok(!/gitleaks\s+(protect|detect)\b/.test(m), `${d}: eski gitleaks alt komutu`);
    if (/gitleaks\S*\s+git\b/.test(m)) gitKullanimi++;
  }
  assert.ok(gitKullanimi >= 3, "gitleaks git kullanımı bulunamadı");
});

test("9: Dependabot'ta yalnız typescript major yok sayılır", () => {
  for (const yg of YIGINLAR) {
    const m = oku("yigin", yg, ".github", "dependabot.yml");
    const adlar = [...m.matchAll(/dependency-name:\s*(\S+)/g)].map((x) => x[1]);
    for (const a of adlar) assert.equal(a, "typescript", `${yg}: typescript dışı ignore: ${a}`);
    if (adlar.length > 0) assert.match(m, /version-update:semver-major/);
  }
  for (const yg of TS_YIGINLARI) assert.match(oku("yigin", yg, ".github", "dependabot.yml"), /dependency-name:\s*typescript/);
});

// --- Ölçüt 13: belge ve lisans, sır ------------------------------------------------------
test("13: README copier copy ve copier update anlatır; LICENSE MIT Alparslan Semiz", () => {
  const r = oku("README.md");
  assert.match(r, /copier[^\n]*copy/);
  assert.match(r, /copier[^\n]*update/);
  const l = oku("LICENSE");
  assert.match(l, /^MIT License/);
  assert.match(l, /Alparslan Semiz/);
});

test("13: repoda sır biçimli dizge ve kişisel e-posta yok", () => {
  const desenler = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bsk-[A-Za-z0-9]{32,}\b/,
    /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/,
  ];
  const eposta = /[A-Za-z0-9._%+-]+@(?!example\.|users\.noreply\.github\.com)[A-Za-z0-9-]+\.(com|net|org|de|edu|tr)\b/;
  for (const d of tumDosyalar(KOK).filter(metinMi)) {
    if (/kabul\.test\.mjs$/.test(d)) continue;
    const m = readFileSync(d, "utf8");
    for (const p of desenler) assert.ok(!p.test(m), `${d}: sır biçimi ${p}`);
    const e = eposta.exec(m);
    assert.ok(!e, `${d}: e-posta benzeri: ${e?.[0]}`);
  }
});

// --- Regresyon: liste cevabı üreten, Biome kullanan yığınlarda answers dosyası girintisi -----------
test("1: hono-workers ve astro-site answers şablonu liste öğelerini girintili yazar (Biome format)", () => {
  for (const yg of ["hono-workers", "astro-site"]) {
    const ad = readdirSync(yol("yigin", yg)).find((a) => a.includes("answers_file"));
    assert.ok(ad, `${yg}: answers şablonu yok`);
    assert.ok(readFileSync(yol("yigin", yg, ad), "utf8").includes("regex_replace('(?m)^- '"), `${yg}: liste girintisi düzeltmesi yok`);
  }
});

test("1: hono-workers [zamanli, llm] üretimi .copier-answers.yml'de girintili liste yazar", () => {
  const sablon = gecici();
  cpSync(yol("copier.yml"), join(sablon, "copier.yml"));
  cpSync(yol("ortak"), join(sablon, "ortak"), { recursive: true });
  cpSync(yol("yigin", "hono-workers"), join(sablon, "yigin", "hono-workers"), {
    recursive: true,
    filter: (k) => !/[\\/](node_modules|\.wrangler|dist|coverage)([\\/]|$)/.test(k),
  });
  const veri = join(gecici(), "veri.yml");
  writeFileSync(veri, "yigin: hono-workers\nseviye: prototip\nprofiller: [zamanli, llm]\n");
  const cikti = join(gecici(), "urun");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(oku("copier.yml"));
  const [komut, ...arg] = process.env.COPIER ? process.env.COPIER.split(" ") : ["uvx", `copier@${s[1]}`];
  const r = kos(komut, [...arg, "copy", "--defaults", "--data-file", veri, sablon, cikti], { timeout: 120_000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const cevap = readFileSync(join(cikti, ".copier-answers.yml"), "utf8");
  assert.match(cevap, /^profiller:$/m);
  assert.match(cevap, /^ {2}- zamanli$/m, cevap);
  assert.match(cevap, /^ {2}- llm$/m, cevap);
  assert.doesNotMatch(cevap, /^- /m, cevap);
});
