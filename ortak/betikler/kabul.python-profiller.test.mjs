// Kabul testi (python-cli profilleri `llm` ve `belge`): yalnız kabul ölçütlerinden ve dışarıdan görünen
// davranıştan türetilir. Gerçek copier ile python-cli üretilir (kurulum ve araç koşusu yok; onlar kökteki
// `gorev.py kontrol` ile gorev.py tarafından ayrıca doğrulanır). Yazılanlar mkdtemp altındadır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-py-profil-"));
  GECICI.push(d);
  return d;
};
const oku = (...p) => readFileSync(join(KOK, ...p), "utf8");
const kos = (komut, args, secenek = {}) => spawnSync(komut, args, { encoding: "utf8", timeout: 120_000, ...secenek });

function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(oku("copier.yml"));
  return ["uvx", `copier@${s[1]}`];
}

function dosyalar(dizin, sonuc = []) {
  for (const ad of readdirSync(dizin)) {
    if ([".git", ".venv", "node_modules", "__pycache__"].includes(ad)) continue;
    const y = join(dizin, ad);
    if (statSync(y).isDirectory()) dosyalar(y, sonuc);
    else sonuc.push(y);
  }
  return sonuc;
}

// Küçük şablon: gerçek copier.yml + ortak/ + yigin/python-cli (git ve kurulum yok).
let SABLON = "";
before(() => {
  SABLON = gecici();
  cpSync(join(KOK, "copier.yml"), join(SABLON, "copier.yml"));
  cpSync(join(KOK, "ortak"), join(SABLON, "ortak"), { recursive: true });
  mkdirSync(join(SABLON, "yigin"));
  cpSync(join(KOK, "yigin", "python-cli"), join(SABLON, "yigin", "python-cli"), { recursive: true });
});

const URETIMLER = new Map();
function uret(ad, veri) {
  if (URETIMLER.has(ad)) return URETIMLER.get(ad);
  const hedef = join(gecici(), "urun");
  const dosya = join(gecici(), "veri.yml");
  writeFileSync(dosya, `yigin: python-cli\nseviye: urun\n${veri}`);
  const [komut, ...ek] = copierKomutu();
  const r = kos(komut, [...ek, "copy", "--defaults", "--data-file", dosya, SABLON, hedef]);
  assert.equal(r.status, 0, `${ad}: copier ${r.status}\n${r.stdout}${r.stderr}`);
  const sonuc = { hedef, oku: (...p) => readFileSync(join(hedef, ...p), "utf8"), var: (...p) => existsSync(join(hedef, ...p)) };
  URETIMLER.set(ad, sonuc);
  return sonuc;
}

const LLM_DOSYALARI = [
  "src/urun/features/llm/__init__.py", "src/urun/features/llm/core.py", "src/urun/features/llm/ports.py",
  "src/urun/features/llm/adapters.py", "src/urun/features/llm/use_cases.py", "src/urun/features/llm/istemler/ozet.v1.md",
  "scripts/llm_eval.py", "evals/llm/ozet.jsonl", "tests/unit/test_llm_core.py", "tests/unit/test_llm_use_cases.py",
  "docs/adr/0010-llm-katmani.md",
];
const BELGE_DOSYALARI = [
  "src/urun/features/belge/__init__.py", "src/urun/features/belge/core.py", "src/urun/features/belge/ports.py",
  "src/urun/features/belge/adapters.py", "src/urun/features/belge/use_cases.py", "tests/unit/test_belge_core.py",
  "tests/integration/test_belge_turet.py", "tests/golden/kayitlar/ornek.json", "tests/golden/beklenen.txt",
  "kayitlar/ornek.json", "docs/adr/0011-belge-hatti.md",
];

// --- Kombinasyonlar ---------------------------------------------------------------------------
test("kombinasyonlar: python urun [llm, belge] ve python prototip [llm] dosyaları var", () => {
  const urun = oku("betikler", "kombinasyonlar", "python-cli-urun-profiller.yml");
  assert.match(urun, /^yigin: python-cli$/m);
  assert.match(urun, /^seviye: urun$/m);
  assert.match(urun, /^profiller: \[llm, belge\]$/m);
  const proto = oku("betikler", "kombinasyonlar", "python-cli-prototip-llm.yml");
  assert.match(proto, /^seviye: prototip$/m);
  assert.match(proto, /^profiller: \[llm\]$/m);
});

// --- Kapı kırma eklentileri ----------------------------------------------------------------------
function liste(betik, cevaplar) {
  const urun = gecici();
  writeFileSync(join(urun, ".copier-answers.yml"), cevaplar);
  const r = kos("python3", [join(KOK, "betikler", "kir", betik), "liste", urun]);
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split("\n").filter(Boolean).map((s) => s.split("|"));
}
const TABAN = "_commit: v0.0.1\nyigin: python-cli\nseviye: urun\n";

test("kir eklentisi python-cli.llm: bütçe, yasak import ve eval eşiği; yalnız llm seçiliyse", () => {
  const adlar = liste("python-cli.llm.py", `${TABAN}profiller:\n- llm\n`).map((s) => s[0]);
  assert.deepEqual(adlar, ["llm-butce-kesici", "llm-yasak-import", "llm-eval-esik"]);
  assert.deepEqual(liste("python-cli.llm.py", `${TABAN}profiller:\n- belge\n`), []);
  assert.deepEqual(liste("python-cli.llm.py", `${TABAN}profiller: []\n`), []);
  assert.equal(liste("python-cli.llm.py", `${TABAN}profiller: [belge, llm]\n`).length, 3, "satır içi liste tanınmalı");
  const satirlar = liste("python-cli.llm.py", `${TABAN}profiller:\n- llm\n`);
  assert.deepEqual(satirlar.map((s) => s[1]), ["uv run python -m scripts.gorev test", "uv run python -m scripts.gorev sinir", "uv run python -m scripts.gorev eval"]);
});

test("kir eklentisi python-cli.belge: altın test, yasak import ve gevşek doğrulama; yalnız belge seçiliyse", () => {
  const adlar = liste("python-cli.belge.py", `${TABAN}profiller:\n- belge\n- llm\n`).map((s) => s[0]);
  assert.deepEqual(adlar, ["belge-altin-test", "belge-yasak-import", "belge-gevsek-dogrulama"]);
  assert.deepEqual(liste("python-cli.belge.py", `${TABAN}profiller:\n- llm\n`), []);
  assert.deepEqual(liste("python-cli.belge.py", `${TABAN}profiller: []\n`), []);
});

test("kir eklentileri: beklenen regex'ler kapının gerçek mesajıyla eşleşir (kapı betiği ve test adları)", () => {
  const sinir = oku("yigin", "python-cli", "scripts", "sinir.py");
  assert.match(sinir, /SINIR KAPISI KIRMIZI/);
  const llm = oku("yigin", "python-cli", "scripts", "{% if 'llm' in profiller %}llm_eval.py{% endif %}.jinja");
  assert.match(llm, /KIRMIZI = "LLM EVAL KIRMIZI"/);
  assert.match(llm, /\{KIRMIZI\}: dogruluk %\{yuzde\} < esik %\{esik\}/);
  const testLlm = oku("yigin", "python-cli", "tests", "unit", "{% if 'llm' in profiller %}test_llm_core.py{% endif %}.jinja");
  assert.match(testLlm, /def test_butce_istek_tavani_doldu/);
  const testBelge = oku("yigin", "python-cli", "tests", "unit", "{% if 'belge' in profiller %}test_belge_core.py{% endif %}.jinja");
  assert.match(testBelge, /def test_baski_kaynagi_altin_dosyayla_ayni/);
  assert.match(testBelge, /def test_kayit_coz_gecersiz_kaydi_dosya_adiyla_reddeder/);
});

// --- Üretim: dosyalar profile göre var ya da yok -------------------------------------------------------
test("üretim: profilsiz üründe profil dosyası, eval hedefi ve profil ADR'si yok", () => {
  const u = uret("sade", "");
  for (const d of [...LLM_DOSYALARI, ...BELGE_DOSYALARI]) assert.ok(!u.var(d), `profilsiz üründe var: ${d}`);
  assert.ok(!/^    "eval": /m.test(u.oku("scripts", "gorev.py")), "profilsiz gorev.py'de eval görevi var");
  assert.ok(!/APP_LLM|APP_BELGE/.test(u.oku(".env.example")));
});

test("üretim: yalnız llm profilinde llm dosyaları var, belge dosyaları yok; kontrol eval içerir", () => {
  const u = uret("llm", "profiller: [llm]\n");
  for (const d of LLM_DOSYALARI) assert.ok(u.var(d), `llm: dosya yok: ${d}`);
  for (const d of BELGE_DOSYALARI) assert.ok(!u.var(d), `yalnız llm: belge dosyası var: ${d}`);
  const mk = u.oku("scripts", "gorev.py");
  assert.match(mk, /^KONTROL = \([\s\S]*"test",\n    "eval",\n\)$/m, "kontrol görevi eval'i içermiyor");
  assert.match(mk, /^    "eval": \[f"\{UV\} python scripts\/llm_eval\.py --esik \d+"\],$/m);
});

test("üretim: yalnız belge profilinde belge dosyaları var, llm dosyaları yok; kontrol eval içermez", () => {
  const u = uret("belge", "profiller: [belge]\n");
  for (const d of BELGE_DOSYALARI) assert.ok(u.var(d), `belge: dosya yok: ${d}`);
  for (const d of LLM_DOSYALARI) assert.ok(!u.var(d), `yalnız belge: llm dosyası var: ${d}`);
  assert.ok(!/\beval\b/.test(u.oku("scripts", "gorev.py")));
  assert.match(u.oku(".gitignore"), /^data\/$/m, "turetilmis SQLite icin data/ .gitignore'da olmali");
  assert.match(u.oku(".gitignore"), /^\*\.db$/m);
});

test("üretim: eval eşiği ortak esikler.toml'daki llm_eval'dir (elle yazılmış sayı yok)", () => {
  const esik = /^llm_eval = (\d+)$/m.exec(oku("ortak", "esikler.toml"))[1];
  const u = uret("llm", "profiller: [llm]\n");
  assert.match(u.oku("scripts", "gorev.py"), new RegExp(`llm_eval\\.py --esik ${esik}"\\],$`, "m"));
  assert.match(u.oku("scripts", "llm_eval.py"), new RegExp(`--esik ${esik} \\[--set`));
  assert.match(u.oku("README.md"), new RegExp(`doğruluk ≥ %${esik}`));
  const sablon = oku("yigin", "python-cli", "scripts", "gorev.py.jinja");
  assert.ok(!/llm_eval\.py --esik \d+/.test(sablon), "gorev.py şablonunda sabit eval eşiği");
});

// --- Bağımlılık ve kilit dosyası değişmez ------------------------------------------------------------
test("profiller yeni bağımlılık eklemez: pyproject bağımlılıkları ve uv.lock profilsiz üretimle aynı", () => {
  const sade = uret("sade", "");
  const tam = uret("tam", "profiller: [llm, belge]\n");
  const bagimlilik = (u) => /^dependencies = \[[^\]]*\]/m.exec(u.oku("pyproject.toml"))[0];
  assert.equal(bagimlilik(tam), bagimlilik(sade));
  assert.match(bagimlilik(tam), /^dependencies = \[\n {4}"pydantic-settings>=[\d.]+",\n\]$/);
  const grup = (u) => /^\[dependency-groups\][\s\S]*?\n\n\[project\.scripts\]/m.exec(u.oku("pyproject.toml"))[0];
  assert.equal(grup(tam), grup(sade));
  assert.equal(tam.oku("uv.lock"), sade.oku("uv.lock"), "uv.lock profille değişti");
  assert.equal(tam.oku("package-lock.json"), sade.oku("package-lock.json"));
});

// --- Sınırlar: core/ports/use_cases G/S import etmez; bastırma yorumu yok --------------------------------
const YASAK_IMPORT = /^\s*(?:import|from)\s+(sqlite3|httpx|requests|urllib\S*|urllib3|http\S*|socket|os|subprocess|shutil|pathlib|tempfile|glob|io)\b/m;

test("üretim: core, ports ve use_cases G/S kütüphanesi import etmez; adaptör yalnız cli'dan bağlanır", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  for (const ozellik of ["llm", "belge"])
    for (const modul of ["core", "ports", "use_cases"]) {
      const m = u.oku("src", "urun", "features", ozellik, `${modul}.py`);
      assert.ok(!YASAK_IMPORT.test(m), `${ozellik}/${modul}.py G/S import ediyor`);
      assert.ok(!/features\.(llm|belge)\.adapters/.test(m), `${ozellik}/${modul}.py adaptör import ediyor`);
    }
  const cli = u.oku("src", "urun", "cli.py");
  assert.match(cli, /features\.llm\.adapters/);
  assert.match(cli, /features\.belge\.adapters/);
  assert.ok(!/features\.belge/.test(u.oku("src", "urun", "features", "llm", "core.py")), "özellikler birbirini import ediyor");
});

test("üretim: profil dosyalarında bastırma yorumu yok; yalnız adaptör ve araç-çalıştırıcı (gorev, arac, ci_adim) dosyalarına dosya bazında istisna", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  const yeni = [...LLM_DOSYALARI, ...BELGE_DOSYALARI].filter((d) => d.endsWith(".py"));
  for (const d of yeni) assert.ok(!/noqa|type:\s*ignore|pyright:\s*ignore/i.test(u.oku(d)), `${d}: bastırma yorumu`);
  const pj = u.oku("pyproject.toml");
  assert.match(pj, /"src\/urun\/features\/llm\/adapters\.py" = \["S310"\]/);
  assert.match(pj, /"src\/urun\/features\/belge\/adapters\.py" = \["S603"\]/);
  const istisnalar = [...pj.matchAll(/^"([^"]+)" = \[([^\]]*)\]/gm)].map((m) => m[1]);
  assert.match(pj, /"scripts\/gorev\.py" = \["S603"\]/);
  assert.match(pj, /"scripts\/arac\.py" = \["S310", "S606"\]/);
  assert.match(pj, /"scripts\/ci_adim\.py" = \["S603", "S607"\]/);
  assert.match(pj, /"scripts\/kapi_esik\.py" = \["S603", "S607"\]/);
  assert.match(pj, /"scripts\/yerel_kontrol\.py" = \["S603", "S607"\]/);
  assert.deepEqual(istisnalar.sort(), ["scripts/arac.py", "scripts/ci_adim.py", "scripts/gorev.py", "scripts/kapi_esik.py", "scripts/yerel_kontrol.py", "src/urun/features/belge/adapters.py", "src/urun/features/llm/adapters.py", "tests/**"]);
  const kaynakIstisnalari = [...pj.matchAll(/^"(src\/[^"]+)" = \[([^\]]*)\]/gm)].map((m) => m[2]);
  assert.ok(kaynakIstisnalari.length === 2 && kaynakIstisnalari.every((k) => !/PLR/.test(k)), "kaynak istisnası PLR kuralı kapatıyor");
});

// --- Sır ve kişisel bilgi ------------------------------------------------------------------------------
test("üretim: anahtar yalnız ortamdan; .env.example yalnız ad; koda gömülü sır ve e-posta yok", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  const env = u.oku(".env.example");
  assert.match(env, /^APP_LLM_ANAHTAR=$/m, "anahtar değeri boş olmalı (yalnız ad)");
  assert.match(env, /^APP_LLM_MODEL=$/m);
  for (const s of env.split("\n").filter((x) => /^APP_/.test(x) && !/^APP_(DB_PATH|LOG_LEVEL|LOG_FORMAT)=/.test(x)))
    assert.ok(!/(sk-|ghp_|secret|token=\S{10,})/i.test(s), `.env.example: sır benzeri değer: ${s}`);
  const adapters = u.oku("src", "urun", "features", "llm", "adapters.py");
  assert.ok(!/os\.environ|getenv/.test(adapters), "adaptör ortamı doğrudan okumamalı (ayar cli'dan gelir)");
  assert.match(u.oku("src", "urun", "shared", "config.py"), /llm_anahtar: SecretStr \| None = None/);
  assert.ok(!/llm_anahtar/.test(u.oku("src", "urun", "shared", "log.py")), "anahtar log modülüne sızmamalı");
  const gercekEposta = /[A-Za-z0-9._%+-]+@(?!example\.|.*\.invalid|.*\.test)[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
  for (const d of dosyalar(u.hedef).filter((f) => /\.(py|md|jsonl?|txt|toml|example)$/.test(f)))
    assert.ok(!gercekEposta.test(readFileSync(d, "utf8")), `${relative(u.hedef, d)}: e-posta deseni`);
});

test("üretim: ürünün kendi mimari_denetim betiği profilli üründe temiz (ADR biçimi, MIMARI yer tutucusuz)", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  const r = kos("python3", [join(u.hedef, "scripts", "mimari_denetim.py"), "--repo", u.hedef]);
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  for (const adr of ["0010-llm-katmani.md", "0011-belge-hatti.md"]) {
    const m = u.oku("docs", "adr", adr);
    assert.match(m, /^Durum: Kabul edildi$/m);
    assert.match(m, /^Kapı: 1Y$/m);
    assert.ok((/## Değerlendirilen seçenekler\n([\s\S]*?)\n## /.exec(m)[1].match(/^- /gm) ?? []).length >= 2, `${adr}: en az 2 seçenek`);
  }
  assert.match(u.oku("docs", "MIMARI.md"), /features\/llm/);
  assert.match(u.oku("docs", "MIMARI.md"), /features\/belge/);
});

test("üretim: README profilleri, komutları ve secret adını anlatır; RISKS profil risklerini içerir", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  const r = u.oku("README.md");
  for (const parca of ["`llm`", "`belge`", "uv run python -m scripts.gorev eval", "APP_LLM_ANAHTAR", "llm ozetle", "belge turet", "pdftotext", "typst", "Secret'lar"])
    assert.ok(r.includes(parca), `README'de yok: ${parca}`);
  const sade = uret("sade", "").oku("README.md");
  assert.ok(!sade.includes("APP_LLM_ANAHTAR") && !sade.includes("belge turet"), "profilsiz README profil anlatıyor");
  assert.match(sade, /secret yoktur/);
  const risk = oku("yigin", "python-cli", "RISKS.md");
  assert.match(risk, /yalnız `llm`/);
  assert.match(risk, /yalnız `belge`/);
});

test("üretim: pyproject'te yeni araç yok, mutmut kapsamı notes'ta kalır; eval betiği ve eşik kapı uyumunda", () => {
  const u = uret("tam", "profiller: [llm, belge]\n");
  const pj = u.oku("pyproject.toml");
  const mutmut = /\[tool\.mutmut\][\s\S]*?source_paths = \[([^\]]*)\]/.exec(pj)[1];
  assert.ok(/features\/notes\/core\.py/.test(mutmut) && !/llm|belge/.test(mutmut));
  const r = kos("python3", [join(u.hedef, "scripts", "kapi_esik.py"), "--repo", u.hedef]);
  assert.equal(r.status, 0, `kapi_esik profilli üründe kırmızı: ${r.stdout}${r.stderr}`);
});
