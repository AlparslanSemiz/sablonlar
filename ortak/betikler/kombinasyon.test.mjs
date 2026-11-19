// Kombinasyon dizini (betikler/kombinasyonlar/*.yml) ve kapı kırma eklentileri (betikler/kir/<yigin>.<ek>.sh)
// için yapısal denetim; yığın/profil/modül soruları için copier reddi ve varsayılanlar.
// Makine durumuna bağlı değildir: yazılanlar mkdtemp altındadır, alt süreçlere zaman aşımı verilir.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const oku = (...p) => readFileSync(join(KOK, ...p), "utf8");
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kombinasyon-"));
  GECICI.push(d);
  return d;
};
const kos = (komut, args, secenek = {}) => spawnSync(komut, args, { encoding: "utf8", timeout: 120_000, ...secenek });
// Kir betiği .sh (bash) ya da .py (python3; K36 sonrası yeni betikler) olabilir.
const kirKos = (betik, args) => kos(betik.endsWith(".py") ? "python3" : "bash", [betik, ...args]);

const COPIER = oku("copier.yml");
const SEVIYELER = ["prototip", "urun"];
// copier.yml'deki seçenekler (yığın adları) ve yığına göre profil/modül sözlüğü.
const YIGINLAR = ["hono-workers", "python-cli", "vite-react", "astro-site", "godot-oyun", "ts-kutuphane", "hono-ssr"];
const PROFILLER = {
  "hono-workers": ["zamanli", "llm", "veritabani"],
  "python-cli": ["llm", "belge", "veritabani"],
  "ts-kutuphane": ["mcp"],
};
const MODULLER = { "astro-site": ["blog", "waitlist", "alt-alan"] };
const MIN_KOMBINASYON = 6;

// Sorulan (when: false olmayan) copier soruları: kombinasyon dosyası yalnız bunları taşıyabilir.
function sorular() {
  const adlar = [];
  for (const [, ad, govde] of COPIER.matchAll(/^([a-z][a-z0-9_]*):\n((?:[ \t]+.*\n|\n)+)/gm))
    if (!/^[ \t]+when:\s*false\s*$/m.test(govde)) adlar.push(ad);
  return adlar;
}

// Kombinasyon dosyası: yorum satırları, `anahtar: değer`, `anahtar: [a, b]` ve blok listesi (`- a`).
export function kombinasyonCoz(metin) {
  const sonuc = {};
  let liste = null;
  metin.split("\n").forEach((ham, i) => {
    const satir = ham.trimEnd();
    if (satir.trim() === "" || satir.trimStart().startsWith("#")) return;
    const oge = /^\s+-\s+(\S.*)$/.exec(satir);
    if (oge) {
      assert.ok(liste, `satır ${i + 1}: liste öğesi anahtarsız: ${ham}`);
      sonuc[liste].push(oge[1].trim());
      return;
    }
    const kv = /^([a-z][a-z0-9_]*):\s*(.*)$/.exec(satir);
    assert.ok(kv, `satır ${i + 1}: biçim anahtar: değer değil: ${ham}`);
    const [, anahtar, deger] = kv;
    assert.ok(!(anahtar in sonuc), `satır ${i + 1}: yinelenen anahtar ${anahtar}`);
    liste = null;
    if (deger === "") {
      sonuc[anahtar] = [];
      liste = anahtar;
    } else if (/^\[.*\]$/.test(deger)) {
      sonuc[anahtar] = deger.slice(1, -1).split(",").map((x) => x.trim()).filter(Boolean);
    } else {
      sonuc[anahtar] = deger.replace(/^["']|["']$/g, "");
    }
  });
  return sonuc;
}

function kombinasyonlar() {
  const dizin = join(KOK, "betikler", "kombinasyonlar");
  return readdirSync(dizin)
    .filter((a) => a !== ".gitkeep")
    .sort()
    .map((ad) => ({ ad, metin: readFileSync(join(dizin, ad), "utf8") }));
}

// --- Kombinasyon dosyaları -------------------------------------------------------------
test("kombinasyonlar: dizinde en az 6 .yml var; ad yığınla başlar; yigin ve seviye zorunlu ve geçerli", () => {
  const liste = kombinasyonlar();
  assert.ok(liste.length >= MIN_KOMBINASYON, `kombinasyon sayısı ${liste.length} < ${MIN_KOMBINASYON}`);
  for (const { ad, metin } of liste) {
    assert.match(ad, /^[a-z][a-z0-9-]*\.yml$/, `${ad}: dosya adı slug.yml değil`);
    const v = kombinasyonCoz(metin);
    assert.ok(YIGINLAR.includes(v.yigin), `${ad}: yigin geçersiz: ${v.yigin}`);
    assert.ok(SEVIYELER.includes(v.seviye), `${ad}: seviye geçersiz: ${v.seviye}`);
    assert.ok(ad.startsWith(`${v.yigin}-`), `${ad}: ad yığın adıyla başlamıyor (${v.yigin}-)`);
    assert.ok(existsSync(join(KOK, "yigin", v.yigin)), `${ad}: yigin/${v.yigin} dizini yok`);
  }
});

test("kombinasyonlar: her anahtar sorulan bir copier sorusudur; profil, modül ve masaüstü yığına uyar", () => {
  const izinli = sorular();
  for (const { ad, metin } of kombinasyonlar()) {
    const v = kombinasyonCoz(metin);
    for (const anahtar of Object.keys(v)) assert.ok(izinli.includes(anahtar), `${ad}: copier sorusu değil: ${anahtar}`);
    for (const p of v.profiller ?? []) assert.ok((PROFILLER[v.yigin] ?? []).includes(p), `${ad}: ${v.yigin} için geçersiz profil: ${p}`);
    for (const m of v.moduller ?? []) assert.ok((MODULLER[v.yigin] ?? []).includes(m), `${ad}: ${v.yigin} için geçersiz modül: ${m}`);
    if ("masaustu" in v) {
      assert.equal(v.yigin, "vite-react", `${ad}: masaustu yalnız vite-react`);
      assert.match(v.masaustu, /^(true|false)$/, `${ad}: masaustu bool değil`);
    }
    if ("alt_alan" in v) assert.ok((v.moduller ?? []).includes("alt-alan"), `${ad}: alt_alan için alt-alan modülü gerekir`);
    if ("profiller" in v) assert.ok(Array.isArray(v.profiller), `${ad}: profiller liste değil`);
  }
});

test("kombinasyonlar: aynı cevap kümesi iki dosyada yok; her yığın iki seviyede de var", () => {
  const imzalar = new Map();
  const kapsam = new Set();
  for (const { ad, metin } of kombinasyonlar()) {
    const v = kombinasyonCoz(metin);
    const imza = JSON.stringify(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)));
    assert.ok(!imzalar.has(imza), `${ad}: ${imzalar.get(imza)} ile aynı kombinasyon`);
    imzalar.set(imza, ad);
    kapsam.add(`${v.yigin}/${v.seviye}`);
  }
  for (const yg of ["hono-workers", "python-cli", "vite-react"])
    for (const sv of SEVIYELER) assert.ok(kapsam.has(`${yg}/${sv}`), `kombinasyon yok: ${yg}/${sv}`);
});

test("kombinasyon ayrıştırıcısı biçim dışı satırı, yinelenen anahtarı ve sahipsiz liste öğesini reddeder", () => {
  assert.throws(() => kombinasyonCoz("yigin hono\n"), /biçim/);
  assert.throws(() => kombinasyonCoz("yigin: a\nyigin: b\n"), /yinelenen/);
  assert.throws(() => kombinasyonCoz("  - a\n"), /anahtarsız/);
  const v = kombinasyonCoz("# y\nyigin: hono-workers\nprofiller:\n  - llm\n  - zamanli\nmoduller: [blog, waitlist]\nad: 'x'\n");
  assert.deepEqual(v.profiller, ["llm", "zamanli"]);
  assert.deepEqual(v.moduller, ["blog", "waitlist"]);
  assert.equal(v.ad, "x");
});

// --- Kapı kırma betikleri ve eklentileri ---------------------------------------------------
// Satır sözleşmesi: ad|komut|regex; üç alan dolu, ad slug, regex geçerli ERE (grep -E).
export function kirSatirlariniDenetle(cikti, etiket) {
  const sorunlar = [];
  for (const satir of cikti.split("\n").filter(Boolean)) {
    const [ad, komut, ...geri] = satir.split("|");
    const regex = geri.join("|");
    if (!ad || !komut || !regex) {
      sorunlar.push(`${etiket}: ad|komut|regex değil (regex zorunlu): ${satir}`);
      continue;
    }
    if (!/^[a-z][a-z0-9-]*$/.test(ad)) sorunlar.push(`${etiket}: ad slug değil: ${ad}`);
    const g = kos("grep", ["-E", "--", regex, "/dev/null"]);
    if (g.status === 2) sorunlar.push(`${etiket}: regex geçerli ERE değil: ${regex}`);
  }
  return sorunlar;
}

function kirBetikleri() {
  const dizin = join(KOK, "betikler", "kir");
  const hepsi = readdirSync(dizin).filter((a) => a.endsWith(".sh") || a.endsWith(".py"));
  return {
    ana: hepsi.filter((a) => a.split(".").length === 2),
    // ortak.<ek>.sh: her yığına uygulanan eklenti (yığın adı yok).
    ortak: hepsi.filter((a) => a.split(".").length === 3 && a.startsWith("ortak.")),
    eklenti: hepsi.filter((a) => a.split(".").length === 3 && !a.startsWith("ortak.")),
  };
}

// Eklenti `liste <urun>` çağrısı: ürünün .copier-answers.yml'ine bakar; uygun değilse boş basar.
function urunIskeleti(cevaplar) {
  const d = gecici();
  writeFileSync(join(d, ".copier-answers.yml"), cevaplar);
  return d;
}

export function eklentiDenetle(betik, yigin, ek) {
  const sorunlar = [];
  const calistir = (cevaplar, etiket) => {
    const r = kirKos(betik, ["liste", urunIskeleti(cevaplar)]);
    if (r.status !== 0) return sorunlar.push(`${etiket}: liste çıkış ${r.status}: ${r.stderr}`), "";
    sorunlar.push(...kirSatirlariniDenetle(r.stdout, etiket));
    return r.stdout;
  };
  const taban = `_commit: v0.0.1\nyigin: ${yigin}\nseviye: urun\nad: urun\n`;
  calistir(taban, `${yigin}.${ek}.sh (profil/modül yok)`);
  const secili = calistir(
    `${taban}profiller:\n- ${ek}\nmoduller:\n- ${ek}\nmasaustu: true\n`,
    `${yigin}.${ek}.sh (${ek} seçili)`,
  );
  const profilMi = (PROFILLER[yigin] ?? []).includes(ek) || (MODULLER[yigin] ?? []).includes(ek);
  if (profilMi && secili.trim() === "") sorunlar.push(`${yigin}.${ek}.sh: ${ek} seçiliyken liste boş`);
  const bos = kirKos(betik, ["liste", urunIskeleti(`${taban}profiller: []\nmoduller: []\nmasaustu: false\n`)]);
  if (profilMi && bos.stdout.trim() !== "") sorunlar.push(`${yigin}.${ek}.sh: ${ek} seçili değilken liste boş olmalı`);
  return sorunlar;
}

test("kir betikleri: her ana betik ad|komut|regex basar, regex zorunlu ve geçerli", () => {
  const { ana } = kirBetikleri();
  assert.ok(ana.length >= 3, "ana kir betikleri bulunamadı");
  for (const dosya of ana) {
    const yigin = dosya.replace(/\.(sh|py)$/, "");
    assert.ok(YIGINLAR.includes(yigin), `${dosya}: yığın adı geçersiz`);
    const r = kirKos(join(KOK, "betikler", "kir", dosya), ["liste", urunIskeleti(`yigin: ${yigin}\nseviye: urun\n`)]);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(kirSatirlariniDenetle(r.stdout, dosya), []);
  }
});

test("kir eklentileri: yığın adı geçerli; liste <urun> answers'a göre boş ya da geçerli satır basar", () => {
  const { eklenti } = kirBetikleri();
  for (const dosya of eklenti) {
    const [yigin, ek] = dosya.split(".");
    assert.ok(YIGINLAR.includes(yigin), `${dosya}: yığın adı geçersiz`);
    assert.match(ek, /^[a-z][a-z0-9-]*$/, `${dosya}: ek adı slug değil`);
    assert.deepEqual(eklentiDenetle(join(KOK, "betikler", "kir", dosya), yigin, ek), []);
  }
});

test("kir ortak eklentileri: ortak.<ek>.sh her yığın için geçerli ad|komut|regex satırları basar", () => {
  const { ortak } = kirBetikleri();
  assert.ok(ortak.includes("ortak.kalinti.sh"), "ortak.kalinti.sh yok");
  for (const dosya of ortak) {
    assert.match(dosya.split(".")[1], /^[a-z][a-z0-9-]*$/, `${dosya}: ek adı slug değil`);
    for (const yigin of YIGINLAR) {
      const r = kirKos(join(KOK, "betikler", "kir", dosya), ["liste", urunIskeleti(`yigin: ${yigin}\nseviye: urun\n`)]);
      assert.equal(r.status, 0, r.stderr);
      assert.notEqual(r.stdout.trim(), "", `${dosya}: ${yigin} için liste boş`);
      assert.deepEqual(kirSatirlariniDenetle(r.stdout, `${dosya} (${yigin})`), []);
    }
  }
});

test("eklenti denetimi kendini sınar: regex'siz satır, geçersiz regex ve koşulsuz liste yakalanır", () => {
  const d = gecici();
  const yaz = (ad, govde) => {
    const y = join(d, ad);
    writeFileSync(y, `#!/usr/bin/env bash\n${govde}\n`);
    chmodSync(y, 0o755);
    return y;
  };
  const iyi = yaz("iyi.sh", 'if grep -q "^- llm" "$2/.copier-answers.yml"; then echo "kir-bir|npm run kapi|KIRMIZI"; fi');
  assert.deepEqual(eklentiDenetle(iyi, "hono-workers", "llm"), []);
  const regexsiz = yaz("regexsiz.sh", 'echo "kir-bir|npm run kapi|"');
  assert.match(eklentiDenetle(regexsiz, "hono-workers", "llm").join("\n"), /regex zorunlu/);
  const bozuk = yaz("bozuk.sh", 'echo "kir-bir|npm run kapi|(acik"');
  assert.match(eklentiDenetle(bozuk, "hono-workers", "llm").join("\n"), /geçerli ERE değil/);
  const kosulsuz = yaz("kosulsuz.sh", 'echo "kir-bir|npm run kapi|KIRMIZI"');
  assert.match(eklentiDenetle(kosulsuz, "hono-workers", "llm").join("\n"), /liste boş olmalı/);
  const bosListe = yaz("bos.sh", ":");
  assert.match(eklentiDenetle(bosListe, "hono-workers", "llm").join("\n"), /liste boş$/m);
});

// --- gorev.py dene sözleşmesi (copier gerekmez: yalnız kir adımı) -----------------------------
function kirAdimi(betikGovdesi, adlar = ["python-cli.demo.sh"]) {
  const d = gecici();
  const kir = join(d, "kir");
  mkdirSync(kir);
  for (const ad of adlar) {
    writeFileSync(join(kir, ad), `#!/usr/bin/env bash\ncase "$1" in\n  liste) ${betikGovdesi.liste} ;;\n  uygula) ${betikGovdesi.uygula ?? ":"} ;;\nesac\n`);
  }
  const hedef = join(d, "urun");
  mkdirSync(hedef);
  return kos("python3", ["-B", join(KOK, "betikler", "gorev.py"), "dene", "python-cli", "urun", hedef, "--adim", "kir"], {
    env: { ...process.env, KIR_DIZINI: kir, COPIER: "false" },
    cwd: d,
  });
}

test("gorev dene: kir satırında regex boşsa reddeder; eklenti dosyası bulunur", () => {
  const r = kirAdimi({ liste: 'echo "ornek|true|"' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /python-cli\.demo\.sh: satır ad\|komut\|regex değil \(regex zorunlu\)/);
});

test("gorev dene: kapı başka nedenle kırmızıysa (regex eşleşmiyor) ve hiç kırılmadıysa reddeder", () => {
  const farkli = kirAdimi({ liste: 'echo "ornek|echo baska-hata; exit 1|ARANAN-MESAJ"' });
  assert.notEqual(farkli.status, 0);
  assert.match(farkli.stderr, /beklenen çıktıyı vermedi: \/ARANAN-MESAJ\//);
  const kirilmayan = kirAdimi({ liste: 'echo "ornek|true|x"' });
  assert.notEqual(kirilmayan.status, 0);
  assert.match(kirilmayan.stderr, /kırılmadı/);
});

test("gorev dene: --veri-dosyasi yigin/seviye uyuşmazlığını ve eksik dosyayı reddeder", () => {
  const d = gecici();
  const dosya = join(d, "k.yml");
  writeFileSync(dosya, "yigin: hono-workers\nseviye: urun\n");
  const betik = join(KOK, "betikler", "gorev.py");
  const env = { ...process.env, COPIER: "false" };
  const yanlis = kos("python3", ["-B", betik, "dene", "python-cli", "urun", "--veri-dosyasi", dosya], { env, cwd: d });
  assert.notEqual(yanlis.status, 0);
  assert.match(yanlis.stderr, /veri dosyasında yigin='hono-workers', komut satırında 'python-cli'/);
  const seviye = kos("python3", ["-B", betik, "dene", "hono-workers", "prototip", "--veri-dosyasi", dosya], { env, cwd: d });
  assert.match(seviye.stderr, /veri dosyasında seviye='urun', komut satırında 'prototip'/);
  const yok = kos("python3", ["-B", betik, "dene", "hono-workers", "urun", "--veri-dosyasi", join(d, "yok.yml")], { env, cwd: d });
  assert.match(yok.stderr, /veri dosyası yok/);
});

// --- Yığın/profil/modül soruları: copier tarafından reddedilir ve varsayılanlar ---------------
function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(COPIER);
  return ["uvx", `copier@${s[1]}`];
}

// Küçük şablon: gerçek copier.yml + ortak/, her yığında yalnız answers dosyası üretilir.
const SABLON = (() => {
  let d = null;
  return () => {
    if (d) return d;
    d = gecici();
    cpSync(join(KOK, "copier.yml"), join(d, "copier.yml"));
    cpSync(join(KOK, "ortak"), join(d, "ortak"), { recursive: true });
    for (const yg of YIGINLAR) {
      mkdirSync(join(d, "yigin", yg), { recursive: true });
      writeFileSync(join(d, "yigin", yg, "{{ _copier_conf.answers_file }}.jinja"), "{{ _copier_answers|to_nice_yaml -}}");
    }
    return d;
  };
})();

function uret(kombinasyon) {
  const sablon = SABLON();
  const cikti = join(gecici(), "cikti");
  const veri = join(gecici(), "veri.yml");
  writeFileSync(veri, kombinasyon);
  const [komut, ...ek] = copierKomutu();
  const r = spawnSync(komut, [...ek, "copy", "--defaults", "--data-file", veri, sablon, cikti], { encoding: "utf8", timeout: 120_000 });
  const answers = existsSync(join(cikti, ".copier-answers.yml")) ? readFileSync(join(cikti, ".copier-answers.yml"), "utf8") : "";
  return { ...r, answers, cikti: r.stdout + r.stderr };
}

// answers dosyasındaki blok listesi (anahtar:\n- a\n- b), sıralı.
function listeOku(answers, anahtar) {
  const m = new RegExp(`^${anahtar}:\\n((?:- .*\\n?)+)`, "m").exec(answers);
  return m ? m[1].split("\n").filter(Boolean).map((x) => x.slice(2)).sort() : [];
}

test("copier: yığın dışı profil reddedilir (python-cli + zamanli, hono-workers + belge, bilinmeyen profil)", () => {
  for (const k of [
    "yigin: python-cli\nprofiller: [zamanli]\n",
    "yigin: hono-workers\nprofiller: [belge]\n",
    "yigin: hono-workers\nprofiller: [llm, bilinmeyen]\n",
    "yigin: python-cli\nprofiller: [zamanli, llm]\n",
    "yigin: ts-kutuphane\nprofiller: [llm]\n",
    "yigin: hono-workers\nprofiller: [mcp]\n",
  ]) {
    const r = uret(k);
    assert.notEqual(r.status, 0, `reddedilmedi: ${k}`);
    assert.match(r.cikti, /Invalid choice for 'profiller'|Profil '/, k);
    assert.equal(r.answers, "", `reddedilen üretim answers bıraktı: ${k}`);
  }
});

test("copier: geçerli profiller, modüller ve masaüstü kabul edilir; answers listeleri yazar", () => {
  const hono = uret("yigin: hono-workers\nprofiller: [zamanli, llm]\n");
  assert.equal(hono.status, 0, hono.cikti);
  assert.deepEqual(listeOku(hono.answers, "profiller"), ["llm", "zamanli"]);
  const py = uret("yigin: python-cli\nprofiller: [llm, belge]\n");
  assert.equal(py.status, 0, py.cikti);
  assert.deepEqual(listeOku(py.answers, "profiller"), ["belge", "llm"]);
  const astro = uret("yigin: astro-site\nmoduller: [blog, waitlist, alt-alan]\nalt_alan: panel\nana_dil: tr\n");
  assert.equal(astro.status, 0, astro.cikti);
  assert.deepEqual(listeOku(astro.answers, "moduller"), ["alt-alan", "blog", "waitlist"]);
  assert.match(astro.answers, /^alt_alan: panel$/m);
  assert.match(astro.answers, /^ana_dil: tr$/m);
  const ts = uret("yigin: ts-kutuphane\nprofiller: [mcp]\n");
  assert.equal(ts.status, 0, ts.cikti);
  assert.deepEqual(listeOku(ts.answers, "profiller"), ["mcp"]);
  const vite = uret("yigin: vite-react\nmasaustu: true\n");
  assert.equal(vite.status, 0, vite.cikti);
  assert.match(vite.answers, /^masaustu: true$/m);
});

test("copier: astro modülü ve alt alan doğrulanır; varsayılanlar boş profil/modül, yer tutucu yasal alan, ana dil en", () => {
  const kotu = uret("yigin: astro-site\nmoduller: [odeme]\n");
  assert.notEqual(kotu.status, 0, "bilinmeyen modül reddedilmedi");
  const kotuAlt = uret("yigin: astro-site\nmoduller: [alt-alan]\nalt_alan: Kotu_Ad\n");
  assert.notEqual(kotuAlt.status, 0, "geçersiz alt_alan reddedilmedi");
  assert.match(kotuAlt.cikti, /Alt alan öneki slug olmalı/);
  const astro = uret("yigin: astro-site\n");
  assert.equal(astro.status, 0, astro.cikti);
  assert.match(astro.answers, /^moduller: \[\]$/m);
  assert.match(astro.answers, /^site_sorumlu: ‹.+›$/m);
  assert.match(astro.answers, /^site_adres: ‹.+›$/m);
  assert.match(astro.answers, /^ana_dil: en$/m);
  assert.match(astro.answers, /^ci_surum: v0\.4\.0$/m);
  assert.doesNotMatch(astro.answers, /^alt_alan:/m, "alt-alan modülsüz üründe alt_alan sorulmamalı");
  const hono = uret("yigin: hono-workers\n");
  assert.match(hono.answers, /^profiller: \[\]$/m);
  const vite = uret("yigin: vite-react\n");
  assert.match(vite.answers, /^masaustu: false$/m);
  assert.doesNotMatch(vite.answers, /^(profiller|moduller|site_sorumlu|ana_dil):/m, "vite-react'ta yabancı soru sorulmamalı");
});

// --- gorev.py dene `onceki` adımı: atlama durumları (copier gerekmez) ---------------------------
// Sahte KOK: betik kopyası, ci_surum öntanımlı copier.yml ve bir yığın dizini olan geçici git deposu.
function sahteKok({ etiketler, ciSurum = "v0.4.0", yigin = true }) {
  const kok = gecici();
  mkdirSync(join(kok, "betikler"), { recursive: true });
  cpSync(join(KOK, "betikler", "gorev.py"), join(kok, "betikler", "gorev.py"));
  writeFileSync(join(kok, "copier.yml"), `_min_copier_version: "9.19.1"\n\nci_surum:\n  type: str\n  default: ${ciSurum}\n`);
  if (yigin) {
    mkdirSync(join(kok, "yigin", "python-cli"), { recursive: true });
    writeFileSync(join(kok, "yigin", "python-cli", "README.md.jinja"), "x\n");
  }
  const git = (...a) => kos("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: kok });
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git("commit", "-q", "-m", "x");
  for (const e of etiketler) git("tag", e);
  return { kok, etiketler: () => git("tag", "--sort=-v:refname").stdout.trim().split("\n").filter(Boolean) };
}
function oncekiKos(kok) {
  return kos("python3", ["-B", join(kok, "betikler", "gorev.py"), "dene", "python-cli", "urun", "--adim", "onceki"], {
    cwd: kok,
    env: { ...process.env, COPIER: "false", SAKLA: "" },
  });
}

test("gorev dene onceki: KOK'ta etiket yoksa ya da son etiket ci_surum'a eşitse mesajla atlar, KOK'ta etiket oluşturmaz", () => {
  const yok = sahteKok({ etiketler: [] });
  const r1 = oncekiKos(yok.kok);
  assert.equal(r1.status, 0, r1.stdout + r1.stderr);
  assert.match(r1.stdout, /onceki atlandı: KOK'ta etiket yok/);
  assert.deepEqual(yok.etiketler(), []);
  const esit = sahteKok({ etiketler: ["v0.3.0", "v0.4.0"] });
  const r2 = oncekiKos(esit.kok);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.match(r2.stdout, /onceki atlandı: son etiket \(v0\.4\.0\) ci_surum'a eşit/);
  assert.deepEqual(esit.etiketler(), ["v0.4.0", "v0.3.0"]);
});

test("gorev dene onceki: ci_surum etiketi KOK'ta zaten varsa ve son etiketle yığın yoksa atlar; atlamada klon ve etiket oluşmaz", () => {
  const var_ = sahteKok({ etiketler: ["v0.4.0", "v0.5.0"] });
  const r1 = oncekiKos(var_.kok);
  assert.equal(r1.status, 0, r1.stdout + r1.stderr);
  assert.match(r1.stdout, /onceki atlandı: ci_surum etiketi \(v0\.4\.0\) KOK'ta zaten var/);
  // Son etiketteki ağaçta yığın dizini yok (yığın sonradan eklenmiş): atlanır.
  const eski = sahteKok({ etiketler: [], yigin: false });
  const git = (...a) => kos("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: eski.kok });
  git("tag", "v0.3.0");
  mkdirSync(join(eski.kok, "yigin", "python-cli"), { recursive: true });
  writeFileSync(join(eski.kok, "yigin", "python-cli", "README.md.jinja"), "x\n");
  git("add", "-A");
  git("commit", "-q", "-m", "yigin eklendi");
  const r2 = oncekiKos(eski.kok);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.match(r2.stdout, /onceki atlandı: v0\.3\.0 etiketinde python-cli yığını yok/);
  assert.deepEqual(eski.etiketler(), ["v0.3.0"]);
});

test("gorev dene: öntanımlı adımlarda onceki var, guncelle yok; --adim guncelle tanınır", () => {
  const s = oku("betikler", "gorev.py");
  assert.match(s, /VARSAYILAN_ADIMLAR = "uret,kur,kontrol,kir,update,eski,onceki"/);
  assert.match(s, /\("guncelle", self\.guncelle\)/);
  assert.match(s, /--adim uret,guncelle,kur,kontrol,e2e,kir,update,eski,onceki/);
});
