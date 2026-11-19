// Tutarlılık denetimi: gitleaks.env ile sir.yml aynı mı; tüm iş akışlarında ubuntu-24.04,
// persist-credentials: false, timeout, SHA sabitleme var mı. Bağımlılıksız, satır tabanlı çözümleme.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const SHA = /^[0-9a-f]{40}$/;
const KOK_IS_AKISLARI = ["node-kontrol", "python-kontrol", "mutasyon", "denetim", "sir", "site-denetim"];
// runs-on ubuntu-24.04 kuralının TEK istisnası: üç işletim sistemli masaüstü sürüm iş akışı
// (matris runs-on). Başka dosya için istisna yoktur; timeout, SHA ve persist-credentials yine aranır.
const RUNS_ON_ISTISNASI = [
  "masaustu-surum.yml",
  "masaustu-surum.yml.jinja",
  "{% if masaustu %}masaustu-surum.yml{% endif %}.jinja",
];

function oku(yol) {
  return readFileSync(join(KOK, yol), "utf8");
}

function isAkisiDosyalari() {
  const sonuc = [];
  const tara = (dizin) => {
    for (const ad of readdirSync(dizin)) {
      if (ad === "node_modules" || ad === ".git") continue;
      const yol = join(dizin, ad);
      if (statSync(yol).isDirectory()) tara(yol);
      else if (/[\\/]\.github[\\/]workflows[\\/][^\\/]*\.(yml|yaml)(\.jinja)?$/.test(yol)) sonuc.push(yol);
      else if (/[\\/]\.github[\\/]workflows[\\/].*\.jinja$/.test(yol)) sonuc.push(yol);
    }
  };
  tara(KOK);
  return sonuc.map((y) => relative(KOK, y)).sort();
}

// "jobs:" altındaki iş bloklarını döndürür: { ad, satirlar }. Jinja denetim satırları ({% ... %}) atlanır.
export function isleriAyir(metin) {
  const satirlar = metin.split("\n").filter((s) => !/^\s*\{%/.test(s));
  const bas = satirlar.findIndex((s) => /^jobs:\s*$/.test(s));
  if (bas < 0) return [];
  const isler = [];
  for (const s of satirlar.slice(bas + 1)) {
    const baslik = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(s);
    if (baslik) isler.push({ ad: baslik[1], satirlar: [] });
    else if (isler.length > 0) isler.at(-1).satirlar.push(s);
  }
  return isler;
}

function adimlariAyir(satirlar) {
  const adimlar = [];
  for (const s of satirlar) {
    if (/^ {6}- /.test(s)) adimlar.push([s]);
    else if (adimlar.length > 0) adimlar.at(-1).push(s);
  }
  return adimlar.map((a) => a.join("\n"));
}

// Bir iş akışı metninin ihlallerini döndürür (boş dizi = temiz).
export function ihlaller(metin, ad) {
  const sonuc = [];
  for (const is of isleriAyir(metin)) {
    const govde = is.satirlar.join("\n");
    const cagri = /^ {4}uses:\s*([^\n#]+?)\s*(?:#.*)?$/m.exec(govde);
    if (cagri) {
      if (/@main\b|@master\b/.test(cagri[1])) sonuc.push(`${ad}: ${is.ad}: dal adıyla çağrı (${cagri[1]})`);
      if (!cagri[1].startsWith("./") && !/@(v\d+\.\d+\.\d+|\{\{ ci_surum \}\})$/.test(cagri[1]))
        sonuc.push(`${ad}: ${is.ad}: iş akışı etiketsiz çağrılıyor (${cagri[1]})`);
      continue;
    }
    const runsOn = /^ {4}runs-on:\s*(\S+)/m.exec(govde);
    const istisna = RUNS_ON_ISTISNASI.includes(basename(ad));
    if (!istisna && (!runsOn || runsOn[1] !== "ubuntu-24.04")) sonuc.push(`${ad}: ${is.ad}: runs-on ubuntu-24.04 değil`);
    if (istisna && !runsOn) sonuc.push(`${ad}: ${is.ad}: runs-on yok`);
    if (!/^ {4}timeout-minutes:\s*\d+/m.test(govde)) sonuc.push(`${ad}: ${is.ad}: timeout-minutes yok`);
    for (const adim of adimlariAyir(is.satirlar)) {
      const kullan = /uses:\s*(\S+)/.exec(adim);
      if (kullan) {
        const [eylem, surum = ""] = kullan[1].split("@");
        if (!eylem.startsWith("./") && !SHA.test(surum)) sonuc.push(`${ad}: ${is.ad}: ${eylem} SHA'ya sabit değil`);
      }
      if (/actions\/checkout@/.test(adim) && !/persist-credentials:\s*false/.test(adim))
        sonuc.push(`${ad}: ${is.ad}: checkout persist-credentials: false değil`);
    }
  }
  if (!/^permissions:/m.test(metin)) sonuc.push(`${ad}: üst düzey permissions yok`);
  if (/gitleaks\/gitleaks-action|gitleaks (protect|detect)\b/.test(metin)) sonuc.push(`${ad}: eski gitleaks kullanımı`);
  return sonuc;
}

test("gitleaks.env ile arac.py ARACLAR tablosu aynı sürüm ve sha256'yı taşır; sir.yml arac.py ile koşar", () => {
  const env = oku("ortak/gitleaks.env");
  const surum = /^GITLEAKS_SURUM=(\S+)$/m.exec(env)?.[1];
  const sha = /^GITLEAKS_SHA256=([0-9a-f]{64})$/m.exec(env)?.[1];
  assert.ok(surum && sha, "gitleaks.env içinde sürüm ve sha256 bulunamadı");
  const arac = oku("ortak/betikler/arac.py");
  const kayit = /"gitleaks":\s*Arac\(\s*"([^"]+)",\s*"([0-9a-f]{64})"/.exec(arac);
  assert.ok(kayit, "arac.py ARACLAR içinde gitleaks kaydı bulunamadı");
  assert.equal(kayit[1], surum);
  assert.equal(kayit[2], sha);
  const sir = oku(".github/workflows/sir.yml");
  assert.match(sir, /python3 "\$ARAC" gitleaks git --redact/);
  assert.match(sir, /fetch-depth:\s*0/);
  assert.doesNotMatch(sir, /curl|sha256sum/, "indirme ve doğrulama arac.py'de");
});

test("kökte altı yeniden kullanılır iş akışı var ve workflow_call ile çağrılır", () => {
  for (const ad of KOK_IS_AKISLARI) {
    const metin = oku(`.github/workflows/${ad}.yml`);
    assert.match(metin, /^on:\s*\n\s+workflow_call:/m, `${ad}.yml workflow_call değil`);
    assert.match(metin, /^permissions:\s*\n\s+contents: read\s*$/m, `${ad}.yml contents: read değil`);
  }
});

test("denetim: haftalık çağrılan tür girdisi, npm audit --omit=dev ve pip-audit", () => {
  const metin = oku(".github/workflows/denetim.yml");
  assert.match(metin, /npm audit --omit=dev/);
  assert.match(metin, /scripts\.gorev denetim/);
  assert.match(metin, /tur:\s*\n\s+description:[^\n]*\n\s+type: string/);
});

test("tüm iş akışlarında ubuntu-24.04, timeout, persist-credentials: false ve SHA sabitleme var", () => {
  const dosyalar = isAkisiDosyalari();
  assert.ok(dosyalar.length >= 8, `beklenenden az iş akışı dosyası: ${dosyalar.join(", ")}`);
  const tum = dosyalar.flatMap((d) => ihlaller(oku(d), d));
  assert.deepEqual(tum, []);
});

test("ürün ci.yml şablonları yalnız kökteki iş akışlarını, etiketle çağırır", () => {
  const sablonlar = isAkisiDosyalari().filter((d) => /^yigin\/[^/]+\/\.github\/workflows\/ci\.yml/.test(d));
  assert.ok(sablonlar.length >= 2, "ci.yml şablonları bulunamadı");
  const var_ = new Set(KOK_IS_AKISLARI);
  for (const d of sablonlar) {
    const metin = oku(d).replace(/#.*$/gm, "");
    assert.ok(!/@main\b/.test(metin), `${d}: @main`);
    for (const [, ad] of metin.matchAll(/AlparslanSemiz\/sablonlar\/\.github\/workflows\/([a-z-]+)\.yml@/g))
      assert.ok(var_.has(ad), `${d}: kökte olmayan iş akışı: ${ad}`);
  }
});

test("site-denetim: urun seviyesi araçları (lhci, lychee) sabit sürüm ve SHA ile, fetch-depth 0", () => {
  const metin = oku(".github/workflows/site-denetim.yml");
  assert.match(metin, /@lhci\/cli@\d+\.\d+\.\d+/, "lhci sürümü sabit değil");
  assert.match(metin, /lycheeverse\/lychee-action@[0-9a-f]{40}/, "lychee-action SHA'ya sabit değil");
  assert.match(metin, /fetch-depth:\s*0/);
  assert.match(metin, /lighthouserc\.json/);
  assert.match(metin, /lychee\.toml/);
});

test("runs-on istisnası yalnız masaustu-surum.yml için: başka dosyada matris runs-on yakalanır", () => {
  const matris = [
    "name: x",
    "on: push",
    "permissions:",
    "  contents: read",
    "jobs:",
    "  surum:",
    "    runs-on: ${{ matrix.os }}",
    "    timeout-minutes: 60",
    "    steps:",
    "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
    "        with:",
    "          persist-credentials: false",
    "",
  ].join("\n");
  assert.deepEqual(ihlaller(matris, "yigin/vite-react/.github/workflows/masaustu-surum.yml.jinja"), []);
  assert.deepEqual(ihlaller(matris, ".github/workflows/masaustu-surum.yml"), []);
  assert.match(ihlaller(matris, ".github/workflows/baska.yml").join("\n"), /runs-on ubuntu-24\.04 değil/);
  // İstisna yalnız runs-on içindir: timeout eksikse yine kırmızı.
  const zamansiz = matris.replace("    timeout-minutes: 60\n", "");
  assert.match(ihlaller(zamansiz, ".github/workflows/masaustu-surum.yml").join("\n"), /timeout-minutes yok/);
});

test("denetim kendini sınar: ihlalli iş akışı yakalanır", () => {
  const kotu = [
    "name: x",
    "on: push",
    "jobs:",
    "  a:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - uses: actions/checkout@v4",
    "      - uses: actions/setup-node@3d3c42e5aac5ba805825da76410c181273ba90b1",
    "  b:",
    "    uses: AlparslanSemiz/sablonlar/.github/workflows/sir.yml@main",
    "",
  ].join("\n");
  const sonuc = ihlaller(kotu, "kotu.yml").join("\n");
  for (const parca of ["ubuntu-24.04 değil", "timeout-minutes yok", "SHA'ya sabit değil", "persist-credentials", "dal adıyla", "permissions yok"])
    assert.match(sonuc, new RegExp(parca));
});

// Üründe kontrol görevi Python betiklerini, ruff'ı ve complexipy'yi koşar; önbellekleri çalışma ağacını kirletmemeli.
const PYTHON_ONBELLEK_SATIRLARI = ["__pycache__/", "*.pyc", ".pytest_cache/", ".ruff_cache/", ".complexipy_cache/"];

test("her yığının .gitignore'u Python önbellek satırlarının hepsini içerir", () => {
  const yiginlar = ["python-cli", "hono-workers", "vite-react", "godot-oyun", "ts-kutuphane"];
  for (const y of ["astro-site", "hono-ssr"]) if (existsSync(join(KOK, "yigin", y))) yiginlar.push(y);
  for (const yigin of yiginlar) {
    const satirlar = new Set(oku(`yigin/${yigin}/.gitignore`).split("\n").map((s) => s.trim()));
    for (const satir of PYTHON_ONBELLEK_SATIRLARI)
      assert.ok(satirlar.has(satir), `yigin/${yigin}/.gitignore: ${satir} yok`);
  }
});
