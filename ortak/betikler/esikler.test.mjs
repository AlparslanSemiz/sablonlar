// Eşik tek kaynağı: ortak/esikler.toml biçimi, değerleri, şablonların değişken kullanması ve
// eksik anahtarda üretimin düşmesi. Makine durumuna bağlı değildir: yazılanlar mkdtemp altındadır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

// `anahtar = tamsayı` satırlarını çözer; biçim dışı satır ya da yinelenen anahtar hata verir.
export function esikleriCoz(metin) {
  const sonuc = new Map();
  metin.split("\n").forEach((ham, i) => {
    const s = ham.trim();
    if (s === "" || s.startsWith("#")) return;
    const e = /^([a-z][a-z0-9_]*) = (\d+)$/.exec(s);
    assert.ok(e, `esikler.toml satır ${i + 1}: biçim anahtar = tamsayı değil: ${ham}`);
    assert.ok(!sonuc.has(e[1]), `esikler.toml satır ${i + 1}: yinelenen anahtar ${e[1]}`);
    sonuc.set(e[1], Number(e[2]));
  });
  return sonuc;
}

const ESIKLER = esikleriCoz(oku("ortak", "esikler.toml"));
const DEGISKENLER = {
  esik_dosya: "dosya_satir",
  esik_fonksiyon: "fonksiyon_satir",
  esik_karmasiklik: "bilissel_karmasiklik",
  esik_parametre: "parametre",
  esik_ic_ice: "ic_ice_blok",
  esik_kapsama: "kapsama",
  esik_mutasyon: "mutasyon",
  esik_mutasyon_dusuk: "mutasyon_dusuk",
  esik_mutasyon_yuksek: "mutasyon_yuksek",
  esik_dal: "dal_sayisi",
  esik_kopya_min_token: "kopya_min_token",
  esik_kopya_min_satir: "kopya_min_satir",
  esik_kopya_yuzde: "kopya_yuzde",
  esik_llm_eval: "llm_eval",
  esik_seo_title: "seo_title",
  esik_seo_aciklama: "seo_aciklama",
  esik_paket_kb: "paket_kb",
  esik_worker_kb: "worker_kb",
};

test("esikler.toml: biçim geçerli, anahtarlar benzersiz, beklenen değerler", () => {
  const beklenen = {
    dosya_satir: 300,
    fonksiyon_satir: 50,
    bilissel_karmasiklik: 15,
    parametre: 4,
    ic_ice_blok: 3,
    kapsama: 80,
    mutasyon: 60,
  };
  for (const [k, v] of Object.entries(beklenen)) assert.equal(ESIKLER.get(k), v, `${k}`);
  for (const k of ["dal_sayisi", "kopya_min_token", "kopya_min_satir", "kopya_yuzde"])
    assert.ok(ESIKLER.has(k), `anahtar yok: ${k}`);
  assert.equal(ESIKLER.get("seo_title"), 60);
  assert.equal(ESIKLER.get("seo_aciklama"), 160);
  const llm = ESIKLER.get("llm_eval");
  assert.ok(llm > 0 && llm <= 100, `llm_eval yüzde olmalı: ${llm}`);
  assert.equal(ESIKLER.get("mutasyon_dusuk"), 60);
  assert.equal(ESIKLER.get("mutasyon_yuksek"), 80);
});

test("esikler.toml: paket_kb ve worker_kb (boyut bütçesi, gzip kB) tanımlı ve makul", () => {
  for (const k of ["paket_kb", "worker_kb"]) {
    const v = ESIKLER.get(k);
    assert.ok(Number.isInteger(v) && v >= 50 && v <= 1000, `${k}: ${v}`);
  }
  // Ölçülen boyutun (vite ~101,5 kB; hono worker ~160 kB) en az %15 üstü.
  assert.ok(ESIKLER.get("paket_kb") >= Math.ceil(101.5 * 1.15), "paket_kb ölçümün %15 üstünde değil");
  assert.ok(ESIKLER.get("worker_kb") >= Math.ceil(160 * 1.15), "worker_kb ölçümün %15 üstünde değil");
});

test("esikler.toml: mutasyon_yuksek >= mutasyon_dusuk >= mutasyon (stryker high/low/break)", () => {
  const [y, d, m] = ["mutasyon_yuksek", "mutasyon_dusuk", "mutasyon"].map((k) => ESIKLER.get(k));
  assert.ok(y >= d && d >= m, `sıra bozuk: yuksek=${y} dusuk=${d} mutasyon=${m}`);
});

test("esikler.toml anahtarları ile copier.yml esik_* değişkenleri birebir eşleşir", () => {
  const y = oku("copier.yml");
  const copierDegiskenleri = [...y.matchAll(/^(esik_[a-z0-9_]+):/gm)].map((e) => e[1]).sort();
  assert.deepEqual(copierDegiskenleri, Object.keys(DEGISKENLER).sort());
  assert.deepEqual([...ESIKLER.keys()].sort(), Object.values(DEGISKENLER).sort());
});

test("stryker.config.json.jinja: high, low ve break esikler.toml değişkenlerinden gelir", () => {
  for (const yg of ["hono-workers", "vite-react"]) {
    const s = oku("yigin", yg, "stryker.config.json.jinja");
    assert.match(s, /"high":\s*\{\{ esik_mutasyon_yuksek \}\}/, `${yg}: high`);
    assert.match(s, /"low":\s*\{\{ esik_mutasyon_dusuk \}\}/, `${yg}: low`);
    assert.match(s, /"break":\s*\{\{ esik_mutasyon \}\}/, `${yg}: break`);
  }
});

test("esikler.toml: ayrıştırıcı biçim dışı satırı ve yinelenen anahtarı reddeder", () => {
  assert.throws(() => esikleriCoz("a = 1\na = 2\n"), /yinelenen/);
  assert.throws(() => esikleriCoz("a = 1.5\n"), /biçim/);
  assert.throws(() => esikleriCoz('a = "x"\n'), /biçim/);
  assert.equal(esikleriCoz("# yorum\n\na = 1\n").get("a"), 1);
});

test("copier.yml: esik_* soruları sayı içermez, esik.jinja'dan okur ve when:false'tur", () => {
  const y = oku("copier.yml");
  for (const [degisken, anahtar] of Object.entries(DEGISKENLER)) {
    const blok = new RegExp(`^${degisken}:\\n((?:  .*\\n?)+)`, "m").exec(y);
    assert.ok(blok, `copier.yml'de ${degisken} yok`);
    assert.match(blok[1], /when:\s*false/, `${degisken}: when:false değil`);
    assert.match(blok[1], /type:\s*int/);
    assert.ok(blok[1].includes(`e.esik('${anahtar}')`), `${degisken}: ${anahtar} anahtarını okumuyor`);
    assert.ok(!/default:\s*"?\d/.test(blok[1]), `${degisken}: elle yazılmış sayı`);
  }
});

test("şablonlar: biome tabanı ve jscpd yapılandırması eşikleri değişkenden alır", () => {
  const biome = oku("ortak", "biome.taban.json.jinja");
  for (const d of ["esik_karmasiklik", "esik_fonksiyon", "esik_parametre", "esik_ic_ice", "esik_dosya"])
    assert.ok(biome.includes(`{{ ${d} }}`), `biome tabanı ${d} kullanmıyor`);
  assert.ok(!/"(max|maxLines|maxAllowedComplexity)":\s*\d/.test(biome), "biome tabanında elle sayı var");
  const jscpd = oku("ortak", "jscpd.json.jinja");
  for (const d of ["esik_kopya_min_token", "esik_kopya_min_satir", "esik_kopya_yuzde"])
    assert.ok(jscpd.includes(`{{ ${d} }}`), `jscpd ${d} kullanmıyor`);
  assert.ok(!/"(minTokens|minLines|threshold)":\s*\d/.test(jscpd), "jscpd'de elle sayı var");
  assert.ok(!/semantic|similarity/.test(jscpd.replace(/\{#[\s\S]*?#\}/, "")), "jscpd deterministik değil");
  assert.match(jscpd, /"mode":\s*"strict"/);
  for (const y of ["node_modules", ".venv", "dist"]) assert.ok(jscpd.includes(`**/${y}/**`), `${y} taranıyor`);
});

test("TS yığınlarının package.json şablonunda ESLint yok", () => {
  for (const yg of ["hono-workers", "vite-react"]) {
    const pj = oku("yigin", yg, "package.json.jinja");
    assert.ok(!/eslint/i.test(pj), `${yg}: eslint`);
  }
});

// --- Üretim denemesi: copier ile gerçek kopya --------------------------------------------
function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(oku("copier.yml"));
  return ["uvx", `copier@${s[1]}`];
}

function kucukSablon(esiklerMetni) {
  const d = mkdtempSync(join(tmpdir(), "esik-"));
  GECICI.push(d);
  mkdirSync(join(d, "sablon", "yigin", "vite-react"), { recursive: true });
  cpSync(join(KOK, "copier.yml"), join(d, "sablon", "copier.yml"));
  cpSync(join(KOK, "ortak"), join(d, "sablon", "ortak"), { recursive: true });
  writeFileSync(join(d, "sablon", "ortak", "esikler.toml"), esiklerMetni);
  const cikti = Object.keys(DEGISKENLER).map((v) => `${v}={{ ${v} }}`).join("\n");
  writeFileSync(join(d, "sablon", "yigin", "vite-react", "degerler.txt.jinja"), `${cikti}\n`);
  cpSync(join(KOK, "ortak", "jscpd.json.jinja"), join(d, "sablon", "yigin", "vite-react", "jscpd.json.jinja"));
  return d;
}

function uret(d) {
  const [komut, ...ek] = copierKomutu();
  return spawnSync(
    komut,
    [...ek, "copy", "--defaults", "--data", "yigin=vite-react", "--data", "ad=urun", join(d, "sablon"), join(d, "cikti")],
    { encoding: "utf8", timeout: 120_000 },
  );
}

test("üretim: değişkenler esikler.toml değerlerini verir; jscpd.json üretilir", () => {
  const d = kucukSablon(oku("ortak", "esikler.toml"));
  const r = uret(d);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const degerler = readFileSync(join(d, "cikti", "degerler.txt"), "utf8");
  for (const [degisken, anahtar] of Object.entries(DEGISKENLER))
    assert.match(degerler, new RegExp(`^${degisken}=${ESIKLER.get(anahtar)}$`, "m"), degisken);
  const jscpd = JSON.parse(readFileSync(join(d, "cikti", "jscpd.json"), "utf8"));
  assert.equal(jscpd.minTokens, ESIKLER.get("kopya_min_token"));
  assert.equal(jscpd.threshold, ESIKLER.get("kopya_yuzde"));
});

test("üretim: eksik anahtarda ve tamsayı olmayan değerde başarısız olur, boş değer üretmez", () => {
  const tam = oku("ortak", "esikler.toml");
  const eksik = tam.replace(/^dosya_satir = \d+$/m, "");
  const bozuk = tam.replace(/^dosya_satir = \d+$/m, "dosya_satir = otuz");
  for (const metin of [eksik, bozuk]) {
    assert.notEqual(metin, tam);
    const d = kucukSablon(metin);
    const r = uret(d);
    assert.notEqual(r.status, 0, "üretim başarısız olmalıydı");
    assert.ok(!existsSync(join(d, "cikti", "degerler.txt")), "başarısız üretim dosya bıraktı");
  }
});
