// Kabul testleri: iş akışı kapıları (actionlint, zizmor, oasdiff) ve araç betiği ortak/betikler/arac.py.
// Yalnız kabul ölçütlerinden ve dışarıdan görünen davranıştan türetilir. Makine durumuna bağlı değildir:
// repo yolu testin konumundan bulunur, yazılan her şey mkdtemp altındadır, ağ kullanılmaz (indirme
// sahte curl ile taklit edilir, hemen döner), alt süreçlere zaman aşımı verilir.
// Arayüz sözleşmesi: `python3 arac.py <actionlint|zizmor|oasdiff|gitleaks> [argümanlar...]` aracı (sabit sürüm,
// sha256 doğrulamalı) önbelleğe indirip argümanlarla çalıştırır; sha256 uyuşmazsa çıkış 1.
// Davranış testleri (sha uyuşmazlığı, önbellek) ortak/betikler/test_arac.py'dedir; burada statik denetim.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const YIGINLAR = ["hono-workers", "vite-react", "astro-site", "python-cli", "hono-ssr"];
const ARAC_YIGINLARI = [...YIGINLAR, "godot-oyun"];
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const oku = (...p) => readFileSync(join(KOK, ...p), "utf8");
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-is-akisi-"));
  GECICI.push(d);
  return d;
};
const ARAC = join(KOK, "ortak", "betikler", "arac.py");
const KIR_DIZINI = join(KOK, "betikler", "kir");

/** "  anahtar:" ile başlayan bloğu (girinti daha derin ya da boş satır olduğu sürece) döndürür. */
function blok(metin, anahtar, girinti) {
  const satirlar = metin.split("\n");
  const bas = satirlar.findIndex((s) => s.startsWith(" ".repeat(girinti) + anahtar + ":"));
  if (bas < 0) return "";
  const cikti = [satirlar[bas]];
  for (const s of satirlar.slice(bas + 1)) {
    if (/^\s*\{%/.test(s)) continue; // jinja denetim satırları blok sınırı değildir
    if (s.trim() !== "" && s.search(/\S/) <= girinti) break;
    cikti.push(s);
  }
  return cikti.join("\n");
}
/** Bir iş akışındaki `run:` gövdelerini (tek satırlı ve blok) döndürür. */
function runGovdeleri(metin) {
  const satirlar = metin.split("\n");
  const sonuc = [];
  for (let i = 0; i < satirlar.length; i++) {
    const e = /^(\s*)(?:- )?run:\s*(.*)$/.exec(satirlar[i]);
    if (!e) continue;
    if (!/^[|>]/.test(e[2])) {
      sonuc.push(e[2]);
      continue;
    }
    const girinti = e[1].length;
    const govde = [];
    for (let j = i + 1; j < satirlar.length && (satirlar[j].trim() === "" || satirlar[j].search(/\S/) > girinti); j++) govde.push(satirlar[j]);
    sonuc.push(govde.join("\n"));
  }
  return sonuc;
}

// --- Ölçüt 11: arac.py ------------------------------------------------------------------------
test("11: arac.py var, Python sözdizimi geçerli, araçlar linux-x64 için sürüm ve sha256 ile sabit", () => {
  assert.ok(existsSync(ARAC), "ortak/betikler/arac.py yok");
  const sozdizimi = spawnSync("python3", ["-c", "import ast,sys;ast.parse(open(sys.argv[1]).read())", ARAC], { encoding: "utf8", timeout: 30_000 });
  assert.equal(sozdizimi.status, 0, sozdizimi.stderr);
  const metin = readFileSync(ARAC, "utf8");
  assert.match(metin, /actionlint/);
  assert.match(metin, /1\.7\.12/, "actionlint sürümü 1.7.12 olarak kalır");
  assert.match(metin, /zizmor/);
  assert.match(metin, /oasdiff/);
  assert.match(metin, /sablonlar-araclar/, "önbellek dizini adı");
  assert.match(metin, /XDG_CACHE_HOME/, "önbellek XDG_CACHE_HOME'a saygı gösterir");
  assert.match(metin, /\.cache/, "XDG_CACHE_HOME yoksa ~/.cache");
  assert.match(metin, /sha256/);
  assert.match(metin, /linux.{0,4}(x64|x86_64|amd64)/i);
  const shalar = metin.match(/\b[0-9a-f]{64}\b/g) ?? [];
  assert.ok(new Set(shalar).size >= 3, `üç aracın sha256'sı sabit olmalı (bulunan farklı sha256: ${new Set(shalar).size})`);
  assert.match(metin, /8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8/, "mevcut actionlint sha256'sı korunur");
  assert.doesNotMatch(metin, /\blatest\b/i, "sürüm 'latest' ile değil sabit verilir");
});

// sha256 uyuşmazlığı ve önbellek davranışı: ortak/betikler/test_arac.py (Python unittest).
test("11: test_arac.py sha256 uyuşmazlığını ve önbelleği sınar", () => {
  const metin = oku("ortak", "betikler", "test_arac.py");
  assert.match(metin, /sha256/i);
  assert.match(metin, /XDG_CACHE_HOME/);
});

test("11: bilinmeyen araç ve argümansız çağrı sıfırdan farklı çıkışla kırılır", () => {
  const env = { PATH: process.env.PATH, HOME: gecici(), XDG_CACHE_HOME: gecici(), LC_ALL: "C" };
  for (const args of [["bilinmeyen-arac"], []]) {
    const r = spawnSync("python3", [ARAC, ...args], { encoding: "utf8", timeout: 30_000, env });
    assert.notEqual(r.status, 0, `args=${args}`);
  }
});

test("11: her yığının scripts/arac.py.jinja'sı ortak betiği include eder (kopya elle tutulmaz)", () => {
  for (const y of ARAC_YIGINLARI) {
    const yol = join("yigin", y, "scripts", "arac.py.jinja");
    assert.ok(existsSync(join(KOK, yol)), `${yol} yok`);
    assert.match(oku(yol), /\{%-?\s*include\s+'ortak\/betikler\/arac\.py'/, `${yol}: ortak betiği include etmiyor`);
  }
  const ortak = oku("ortak", "betikler", "arac.py");
  assert.doesNotMatch(ortak, /\{\{|\{%/, "jinja include güvenli: ortak betikte jinja sözdizimi yok");
});

// --- Ölçüt 10: kök ve çağrılan iş akışlarında actionlint + zizmor -------------------------------
test("10: kök ci.yml actionlint'i arac.py ile, yanında zizmor'u --offline koşar; satır içi sha256 kalmaz", () => {
  const ci = oku(".github", "workflows", "ci.yml");
  const runlar = runGovdeleri(ci).join("\n");
  assert.match(runlar, /arac\.py actionlint/);
  assert.match(runlar, /arac\.py zizmor[^\n]*--offline/);
  assert.doesNotMatch(ci, /ACTIONLINT_SHA256/, "actionlint indirmesi arac.py'ye taşındı");
  assert.doesNotMatch(ci, /zizmor[^\n]*(GITHUB_TOKEN|GH_TOKEN)|(GITHUB_TOKEN|GH_TOKEN)[^\n]*zizmor/, "zizmor token istemez");
});

test("10: kök ci.yml uret işi fetch-depth: 0 ile çeker", () => {
  const ci = oku(".github", "workflows", "ci.yml");
  const uret = blok(ci, "uret", 2);
  assert.ok(uret, "uret işi yok");
  assert.match(uret, /fetch-depth:\s*0/);
});

for (const ad of ["node-kontrol", "python-kontrol"]) {
  test(`10: ${ad}.yml çağıranın iş akışlarında actionlint ve zizmor'u arac.py ile (--offline) koşar`, () => {
    const metin = oku(".github", "workflows", `${ad}.yml`);
    const runlar = runGovdeleri(metin).join("\n");
    assert.match(runlar, /python3 scripts\/arac\.py actionlint/);
    assert.match(runlar, /python3 scripts\/arac\.py zizmor[^\n]*--offline/);
    assert.match(metin, /persist-credentials:\s*false/);
  });
}

// --- Ölçüt 9: openapi girdisi ve oasdiff breaking ------------------------------------------------
test("9: node-kontrol.yml 'openapi' girdisi (string, öntanımlı boş) alır; run gövdesine doğrudan gömülmez", () => {
  const metin = oku(".github", "workflows", "node-kontrol.yml");
  const girdi = blok(blok(metin, "inputs", 4), "openapi", 6);
  assert.ok(girdi, "workflow_call.inputs.openapi yok");
  assert.match(girdi, /type:\s*string/);
  assert.match(girdi, /default:\s*(""|'')/, "öntanımlı değer boş olmalı");
  for (const govde of runGovdeleri(metin)) assert.doesNotMatch(govde, /\$\{\{\s*inputs\.openapi/, "girdi env üzerinden geçmeli (şablon enjeksiyonu)");
});

test("9: node-kontrol.yml PR'da oasdiff adımını ci_adim.py ile koşar; ci_adim.py oasdiff breaking --fail-on ERR verir, tabanda dosya yoksa mesajla atlar", () => {
  const metin = oku(".github", "workflows", "node-kontrol.yml");
  const runlar = runGovdeleri(metin).join("\n");
  assert.match(runlar, /python3 scripts\/ci_adim\.py oasdiff/);
  assert.match(metin, /github\.event_name == 'pull_request'|github\.base_ref/, "yalnız PR bağlamında");
  assert.match(metin, /inputs\.openapi/);
  assert.match(metin, /OPENAPI_DOSYA:\s*\$\{\{\s*inputs\.openapi/);
  assert.match(metin, /fetch-depth:\s*0/, "taban dal içeriği için geçmiş çekilir");
  const adim = oku("ortak", "betikler", "ci_adim.py");
  assert.match(adim, /"oasdiff",\s*"breaking",\s*"--fail-on",\s*"ERR"/);
  assert.match(adim, /oasdiff atlandi/i, "tabanda dosya yoksa açık mesajla atlanır");
  assert.match(adim, /return 0/, "taban dosya yokluğu kırmaz");
  assert.match(adim, /"git",\s*"show",\s*f"origin\/\{dal\}:\{yol\}"/);
});

test("9: hono-workers ci.yml.jinja kontrol işine openapi: docs/openapi.json verir; diğer yığınlar vermez", () => {
  const hono = oku("yigin", "hono-workers", ".github", "workflows", "ci.yml.jinja");
  assert.match(blok(hono, "kontrol", 2), /with:\s*\n(?:\s*#[^\n]*\n)*\s+openapi:\s*docs\/openapi\.json/);
  for (const y of ["vite-react", "astro-site", "python-cli"]) {
    assert.doesNotMatch(oku("yigin", y, ".github", "workflows", "ci.yml.jinja"), /openapi:/, `${y} openapi girdisi vermemeli`);
  }
});

// --- Ölçüt 10: tüm iş akışlarında zizmor temel bulguları -----------------------------------------
function tumIsAkislari() {
  const sonuc = [];
  const tara = (d) => {
    for (const ad of readdirSync(join(KOK, d), { withFileTypes: true })) {
      if (ad.name === "node_modules" || ad.name === ".git") continue;
      const yol = join(d, ad.name);
      if (ad.isDirectory()) tara(yol);
      else if (/(^|\/)\.github\/workflows\//.test(yol)) sonuc.push(yol);
    }
  };
  tara(".");
  return sonuc.sort();
}

test("10: hiçbir iş akışında pull_request_target, ${{ github.* }} satır içi gömme (şablon enjeksiyonu) ya da kimlik bilgisi sızıntısı yok", () => {
  const dosyalar = tumIsAkislari();
  assert.ok(dosyalar.length >= 8, `iş akışı dosyası az: ${dosyalar.length}`);
  for (const d of dosyalar) {
    const metin = oku(d);
    assert.doesNotMatch(metin, /^\s*pull_request_target\s*:/m, `${d}: pull_request_target`);
    for (const govde of runGovdeleri(metin)) {
      assert.doesNotMatch(govde, /\$\{\{\s*(github\.(head_ref|ref_name|base_ref|event\.|actor)|inputs\.|matrix\.)/, `${d}: run içinde güvenilmez bağlam gömülü: ${govde.slice(0, 80)}`);
    }
    for (const e of metin.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
      if (e[1].startsWith("./") || e[1].includes("{{")) continue;
      if (e[1].includes("AlparslanSemiz/sablonlar/.github/workflows/")) continue; // etiketli yeniden kullanılır iş akışı
      assert.match(e[1], /@[0-9a-f]{40}$/, `${d}: SHA'ya sabit değil: ${e[1]}`);
    }
    if (/actions\/checkout@/.test(metin)) assert.match(metin, /persist-credentials:\s*false/, `${d}: persist-credentials`);
  }
});

test("10: her iş akışının üst düzeyinde permissions var; iş düzeyinde yazma izni yalnız dağıtım ve sürüm işlerinde", () => {
  for (const d of tumIsAkislari()) {
    const metin = oku(d);
    assert.match(metin, /^permissions:/m, `${d}: üst düzey permissions yok`);
    assert.doesNotMatch(metin, /^permissions:\s*write-all/m, `${d}: write-all`);
  }
});

// --- Kir eklentileri -----------------------------------------------------------------------------
function kirListe(betik, yigin) {
  const d = gecici();
  writeFileSync(join(d, ".copier-answers.yml"), `_commit: v0.0.1\nyigin: ${yigin}\nseviye: urun\n`);
  const r = spawnSync("python3", [join(KIR_DIZINI, betik), "liste", d], { encoding: "utf8", timeout: 30_000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split("\n").filter(Boolean);
}

test("kir: ortak.zizmor.py her yığın için pull_request_target senaryosu verir (ad|komut|regex, üçü dolu, regex dangerous-triggers)", () => {
  assert.ok(existsSync(join(KIR_DIZINI, "ortak.zizmor.py")), "betikler/kir/ortak.zizmor.py yok");
  for (const y of YIGINLAR) {
    const satirlar = kirListe("ortak.zizmor.py", y);
    assert.ok(satirlar.length >= 1, `${y}: senaryo yok`);
    for (const s of satirlar) {
      const alanlar = s.split("|");
      assert.equal(alanlar.length >= 3 && alanlar.every(Boolean), true, `${y}: satır ad|komut|regex değil: ${s}`);
    }
    assert.ok(satirlar.some((s) => /zizmor/.test(s.split("|")[1]) && /dangerous-triggers/.test(s)), `${y}: dangerous-triggers beklenmiyor`);
  }
});

test("kir: hono-workers.openapi.py yalnız hono-workers ürünlerinde senaryo verir; regex oasdiff'e ya da openapi'ye bağlı", () => {
  assert.ok(existsSync(join(KIR_DIZINI, "hono-workers.openapi.py")), "betikler/kir/hono-workers.openapi.py yok");
  const satirlar = kirListe("hono-workers.openapi.py", "hono-workers");
  assert.ok(satirlar.length >= 1);
  for (const s of satirlar) {
    const [ad, komut, ...regex] = s.split("|");
    assert.ok(ad && komut && regex.join("|"), `satır ad|komut|regex değil: ${s}`);
    assert.match(s, /oasdiff|openapi/i);
  }
  for (const y of ["python-cli", "vite-react", "astro-site", "hono-ssr"]) assert.deepEqual(kirListe("hono-workers.openapi.py", y), [], `${y}: boş olmalı`);
});

test("kir: iki betik yeni senaryolarda ad eşsiz, uygula bilinmeyen adı reddeder", () => {
  for (const betik of ["ortak.zizmor.py", "hono-workers.openapi.py"]) {
    const adlar = kirListe(betik, "hono-workers").map((s) => s.split("|")[0]);
    assert.equal(new Set(adlar).size, adlar.length, `${betik}: yinelenen ad`);
    const d = gecici();
    const r = spawnSync("python3", [join(KIR_DIZINI, betik), "uygula", "yok-boyle-senaryo", d], { encoding: "utf8", timeout: 30_000 });
    assert.notEqual(r.status, 0, `${betik}: bilinmeyen senaryo kabul edildi`);
  }
});
