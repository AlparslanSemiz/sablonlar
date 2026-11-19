// Kabul testleri (deterministik kapılar): yalnız kabul ölçütlerinden ve dışarıdan görünen davranıştan
// türetilir. Makine durumuna bağlı değildir: repo yolu testin konumundan bulunur, yazılanlar mkdtemp
// altındadır, alt süreçlere zaman aşımı verilir. 3 yığın x 2 seviye üretimi ve kırma senaryoları
// kökteki `gorev.py kontrol` ile (betikler/gorev.py) ayrıca doğrulanır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
// astro-site yığını yigin/ altına eklendiği anda yığın döngülerine girer; Stryker yalnız STRYKERLI'dedir.
const ASTRO = existsSync(join(KOK, "yigin", "astro-site")) ? ["astro-site"] : [];
const SSR = existsSync(join(KOK, "yigin", "hono-ssr")) ? ["hono-ssr"] : [];
const YIGINLAR = ["hono-workers", "python-cli", "vite-react", ...ASTRO, ...SSR];
const TS_YIGINLARI = ["hono-workers", "vite-react", ...ASTRO, ...SSR];
const STRYKERLI = ["hono-workers", "vite-react", ...SSR];
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});

const yol = (...p) => join(KOK, ...p);
const oku = (...p) => readFileSync(yol(...p), "utf8");
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-kapilar-"));
  GECICI.push(d);
  return d;
};
function yaz(kok, goreli, icerik) {
  const hedef = join(kok, goreli);
  mkdirSync(dirname(hedef), { recursive: true });
  writeFileSync(hedef, icerik);
}
function py(betik, args, cwd) {
  const r = spawnSync("python3", [yol("ortak", "betikler", betik), ...args], { encoding: "utf8", timeout: 60_000, cwd });
  return { kod: r.status, cikti: `${r.stdout}${r.stderr}`, satirlar: r.stdout.split("\n").filter(Boolean) };
}
// Şablon dosyası düz ya da .jinja olabilir.
function sablon(...p) {
  for (const aday of [yol(...p), `${yol(...p)}.jinja`]) if (existsSync(aday)) return readFileSync(aday, "utf8");
  assert.fail(`dosya yok: ${p.join("/")}(.jinja)`);
}
function tumDosyalar(dizin, sonuc = []) {
  for (const ad of readdirSync(dizin, { withFileTypes: true })) {
    if ([".git", "node_modules", ".venv", "dist"].includes(ad.name)) continue;
    const y = join(dizin, ad.name);
    if (ad.isDirectory()) tumDosyalar(y, sonuc);
    else sonuc.push(y);
  }
  return sonuc;
}

// --- Ölçüt 1: eşikler tek yerde ---------------------------------------------------------
test("kabul 1: esikler.toml 300/50/15/4/3/80/60 ve jscpd eşiklerini taşır", () => {
  const m = new Map();
  for (const s of oku("ortak", "esikler.toml").split("\n")) {
    const e = /^([a-z_]+) = (\d+)$/.exec(s.trim());
    if (e) m.set(e[1], Number(e[2]));
  }
  const beklenen = { dosya_satir: 300, fonksiyon_satir: 50, bilissel_karmasiklik: 15, parametre: 4, ic_ice_blok: 3, kapsama: 80, mutasyon: 60 };
  for (const [k, v] of Object.entries(beklenen)) assert.equal(m.get(k), v, k);
  assert.ok([...m.keys()].filter((k) => k.startsWith("kopya_")).length >= 1, "jscpd eşiği yok");
});

test("kabul 1: copier.yml, pyproject, jscpd, stryker ve uzunluk argümanında elle yazılmış eşik yok", () => {
  assert.ok(!/default:\s*['"]?(300|50|15)['"]?\s*$/m.test(oku("copier.yml")), "copier.yml düz eşik sayısı");
  const py = sablon("yigin", "python-cli", "pyproject.toml");
  for (const anahtar of ["max-args", "max-positional-args", "max-nested-blocks", "max-complexity-allowed"])
    assert.ok(!new RegExp(`${anahtar}\\s*=\\s*\\d`).test(py), `pyproject.toml: ${anahtar} düz sayı`);
  assert.ok(!/"(minTokens|minLines|threshold)":\s*\d/.test(sablon("ortak", "jscpd.json")), "jscpd düz sayı");
  for (const yg of TS_YIGINLARI) {
    assert.ok(!/--sinir\s+\d/.test(sablon("yigin", yg, "package.json")), `${yg}: uzunluk betiği düz sayı`);
  }
  assert.ok(!/--(fonksiyon|dosya)\s+\d/.test(sablon("yigin", "python-cli", "scripts", "gorev.py")), "python uzunluk argümanı düz sayı");
});

test("kabul 1: stryker break eşiği esikler.toml'dan üretilir (düz sayı yok)", () => {
  for (const yg of STRYKERLI) assert.ok(!/"break":\s*\d/.test(sablon("yigin", yg, "stryker.config.json")), `${yg}: stryker break düz sayı`);
});

// --- Ölçüt 2: TS yığınları --------------------------------------------------------------
test("kabul 2: TS package.json'da Biome tam 2.6.8, jscpd tam sürüm, ESLint yok", () => {
  for (const yg of TS_YIGINLARI) {
    const m = sablon("yigin", yg, "package.json");
    assert.match(m, /"@biomejs\/biome":\s*"2\.6\.8"/, `${yg}: biome tam 2.6.8 değil`);
    assert.match(m, /"jscpd":\s*"\d+\.\d+\.\d+"/, `${yg}: jscpd tam sürüm değil`);
    assert.ok(!/eslint/i.test(m), `${yg}: ESLint var`);
    assert.match(m, /"kopya":\s*"jscpd/, `${yg}: kopya betiği yok`);
  }
});

// --- Ölçüt 3: python-cli ----------------------------------------------------------------
test("kabul 3: python-cli'de C901, mccabe ve max-complexity kalmamıştır", () => {
  const dosyalar = tumDosyalar(yol("yigin", "python-cli")).concat(yol("ortak", "kurallar.md.jinja"));
  for (const d of dosyalar) {
    if (/(uv\.lock|package-lock\.json)/.test(d)) continue;
    const m = readFileSync(d, "utf8");
    assert.ok(!/\bC901\b/.test(m), `${d}: C901`);
    assert.ok(!/mccabe/i.test(m), `${d}: mccabe`);
    assert.ok(!/max-complexity(?!-allowed)/.test(m), `${d}: max-complexity`);
  }
});

test("kabul 3: ruff PLR0913/PLR0917/PLR1702 preview ve explicit-preview-rules ile; complexipy kontrol zincirinde", () => {
  const py = sablon("yigin", "python-cli", "pyproject.toml");
  for (const kod of ["PLR0913", "PLR0917", "PLR1702"]) assert.ok(py.includes(kod), `${kod} yok`);
  assert.match(py, /^preview\s*=\s*true/m);
  assert.match(py, /^explicit-preview-rules\s*=\s*true/m);
  assert.match(py, /complexipy==9\.0\.0/);
  assert.match(py, /\[tool\.complexipy\]/);
  const mk = sablon("yigin", "python-cli", "scripts", "gorev.py");
  assert.match(mk, /^KONTROL = \([\s\S]*"karmasiklik"/m);
  assert.match(mk, /complexipy/);
});

test("kabul 3: uzunluk betiği 50 satırlık fonksiyonu geçirir, 51'i kırar; 300 satırlık dosyayı geçirir, 301'i kırar", () => {
  const fonk = (n) => `def f() -> int:\n${"    pass\n".repeat(n - 2)}    return 0\n`;
  const dosya = (n) => `${"X = 1\n".repeat(n)}`;
  const kos = (ad, icerik) => {
    const d = gecici();
    yaz(d, `src/${ad}.py`, icerik);
    return py("uzunluk.py", ["--kok", join(d, "src"), "--fonksiyon", "50", "--dosya", "300"], d);
  };
  assert.equal(kos("f50", fonk(50)).kod, 0, "50 satır geçmeliydi");
  const k51 = kos("f51", fonk(51));
  assert.equal(k51.kod, 1);
  assert.match(k51.cikti, /f51\.py/);
  assert.equal(kos("d300", dosya(300)).kod, 0, "300 satır geçmeliydi");
  const k301 = kos("d301", dosya(301));
  assert.equal(k301.kod, 1);
  assert.match(k301.cikti, /d301\.py/);
});

test("kabul 3: test_uzunluk.py sınır testlerini içerir; mutasyon_esik.py korunur", () => {
  const t = oku("ortak", "betikler", "test_uzunluk.py");
  for (const n of ["50", "51", "300", "301"]) assert.ok(t.includes(n), `test_uzunluk.py: ${n} sınırı yok`);
  assert.ok(existsSync(yol("yigin", "python-cli", "scripts", "mutasyon_esik.py")));
});

// --- Ölçüt 4: kopya kod -----------------------------------------------------------------
test("kabul 4: jscpd üç yığında kontrol zincirinde, deterministik modda ve ortak yapılandırmadan", () => {
  const cfg = oku("ortak", "jscpd.json.jinja");
  assert.match(cfg, /"mode":\s*"strict"/);
  for (const dizin of ["node_modules", ".venv", "dist"]) assert.ok(cfg.includes(dizin), `jscpd ${dizin} taramayı dışlamıyor`);
  for (const yg of YIGINLAR) {
    assert.match(sablon("yigin", yg, ".jscpd.json"), /include\s+'ortak\/jscpd\.json\.jinja'/, `${yg}: jscpd yapılandırması ortak'tan değil`);
    const kontrol = yg === "python-cli" ? sablon("yigin", yg, "scripts", "gorev.py") : sablon("yigin", yg, "package.json");
    assert.match(kontrol, /kopya/, `${yg}: kopya kapısı yok`);
    assert.ok(!/--semantic|--similarity/.test(kontrol), `${yg}: deterministik olmayan mod`);
  }
});

// --- Ölçüt 5: check_gates ---------------------------------------------------------------
function urunIskeleti() {
  const d = gecici();
  yaz(d, ".copier-answers.yml", "yigin: python-cli\nseviye: urun\n");
  yaz(d, ".kapi-esikler.toml", oku("ortak", "esikler.toml"));
  return d;
}

test("kabul 5: yapılandırma dosyaları silinmişse 1 ile çıkar, ihlalleri satır satır basar", () => {
  const d = urunIskeleti();
  const r = py("check_gates.py", ["--repo", d], d);
  assert.equal(r.kod, 1);
  assert.ok(r.satirlar.length >= 3, r.cikti);
  assert.match(r.cikti, /pyproject\.toml/);
  assert.match(r.cikti, /\.kapi-taban\.json/);
  assert.match(r.satirlar.at(-1), /KIRMIZI/);
});

test("kabul 5: esik dosyası silinmişse 1 ile çıkar", () => {
  const d = gecici();
  yaz(d, ".copier-answers.yml", "yigin: python-cli\nseviye: urun\n");
  const r = py("check_gates.py", ["--repo", d], d);
  assert.equal(r.kod, 1);
  assert.match(r.cikti, /\.kapi-esikler\.toml/);
});

test("kabul 5: bastırma yorumu tabandaki sayıyı aşarsa kırar; dizgideki 'noqa' sayılmaz", () => {
  const d = urunIskeleti();
  yaz(d, "src/a.py", 'x = "noqa"\ny = 1\n');
  const sayim = (repo) => JSON.parse(py("check_gates.py", ["--repo", repo, "--sayim"], repo).cikti);
  assert.equal(sayim(d).noqa, 0, "dizgi içindeki noqa sayıldı");
  yaz(d, "src/a.py", 'x = "noqa"  # noqa: E501\n');
  assert.equal(sayim(d).noqa, 1, "yorumdaki noqa sayılmadı");
  yaz(d, ".kapi-taban.json", JSON.stringify({ ...sayim(d), noqa: 0 }));
  const kirmizi = py("check_gates.py", ["--repo", d], d);
  assert.equal(kirmizi.kod, 1);
  assert.ok(kirmizi.satirlar.some((s) => /noqa/.test(s)), `noqa ihlal satırı yok:\n${kirmizi.cikti}`);
  yaz(d, ".kapi-taban.json", JSON.stringify(sayim(d)));
  const yesilTaban = py("check_gates.py", ["--repo", d], d);
  assert.ok(!yesilTaban.satirlar.some((s) => /noqa/.test(s)), `taban eşitken noqa ihlali:\n${yesilTaban.cikti}`);
});

test("kabul 5: --onceki-taban ile taban değerlerinin artması ihlaldir", () => {
  const d = urunIskeleti();
  yaz(d, "src/a.py", "x = 1  # noqa\n");
  const taban = JSON.parse(py("check_gates.py", ["--repo", d, "--sayim"], d).cikti);
  yaz(d, ".kapi-taban.json", JSON.stringify(taban));
  const onceki = gecici();
  yaz(onceki, "onceki.json", JSON.stringify({ ...taban, noqa: 0 }));
  const artmis = py("check_gates.py", ["--repo", d, "--onceki-taban", join(onceki, "onceki.json")], d);
  yaz(onceki, "esit.json", JSON.stringify(taban));
  const esit = py("check_gates.py", ["--repo", d, "--onceki-taban", join(onceki, "esit.json")], d);
  assert.ok(artmis.satirlar.length > esit.satirlar.length, `artış fazladan ihlal üretmedi:\n${artmis.cikti}\n---\n${esit.cikti}`);
  assert.equal(artmis.kod, 1);
});

// --- Ölçüt 6: mimari_denetim ------------------------------------------------------------
const KURALLAR = oku("ortak", "kurallar.md.jinja").split("\n").filter((s) => /^([1-9]|1[01])\. /.test(s));
const ADR = (kapi, secenekler) =>
  `# 0001: Karar\n\nTarih: 2026-11-19\nDurum: Kabul edildi\nKapı: ${kapi}\n\n## Bağlam\n\nx\n\n## Karar\n\ny\n\n## Değerlendirilen seçenekler\n\n${secenekler.join("\n")}\n`;
function mimariIskeleti() {
  const d = gecici();
  const agents = `# AGENTS\n\n${KURALLAR.join("\n")}\n`;
  yaz(d, "AGENTS.md", agents);
  yaz(d, "CLAUDE.md", agents);
  yaz(d, "docs/MIMARI.md", "# Mimari\n\nGerçek içerik.\n");
  yaz(d, "docs/adr/0001-karar.md", ADR("2Y", ["- **A:** a", "- **B:** b"]));
  yaz(d, ".github/workflows/ci.yml", "jobs:\n  k:\n    uses: AlparslanSemiz/sablonlar/.github/workflows/python-kontrol.yml@v0.1.0\n");
  yaz(d, ".copier-answers.yml", "yigin: python-cli\nseviye: urun\n");
  return d;
}
const mimari = (d) => py("mimari_denetim.py", ["--repo", d], d);

test("kabul 6: uyumlu repoda mimari_denetim 0 döner ve bulgu basmaz", () => {
  assert.equal(KURALLAR.length, 11);
  const r = mimari(mimariIskeleti());
  assert.equal(r.kod, 0, r.cikti);
  assert.equal(r.satirlar.length, 0, r.cikti);
});

const BULGU_VAKALARI = [
  ["MIMARI.md yok", (d) => rmSync(join(d, "docs/MIMARI.md")), /MIMARI\.md/],
  ["MIMARI.md'de {{", (d) => yaz(d, "docs/MIMARI.md", "# Mimari\n\n{{ x }}\n"), /MIMARI\.md/],
  ["MIMARI.md'de ‹", (d) => yaz(d, "docs/MIMARI.md", "# Mimari\n\n‹ad›\n"), /MIMARI\.md/],
  ["MIMARI.md'de TODO", (d) => yaz(d, "docs/MIMARI.md", "# Mimari\n\nTODO\n"), /MIMARI\.md/],
  ["ADR'de Durum yok", (d) => yaz(d, "docs/adr/0001-karar.md", ADR("2Y", ["- **A:** a", "- **B:** b"]).replace("Durum: Kabul edildi\n", "")), /0001-karar\.md/],
  ["ADR'de Bağlam yok", (d) => yaz(d, "docs/adr/0001-karar.md", ADR("2Y", ["- **A:** a", "- **B:** b"]).replace("## Bağlam\n\nx\n\n", "")), /0001-karar\.md/],
  ["ADR'de Karar yok", (d) => yaz(d, "docs/adr/0001-karar.md", ADR("2Y", ["- **A:** a", "- **B:** b"]).replace("## Karar\n\ny\n\n", "")), /0001-karar\.md/],
  ["ADR'de başlık yok", (d) => yaz(d, "docs/adr/0001-karar.md", ADR("2Y", ["- **A:** a", "- **B:** b"]).replace(/^# .*\n/, "")), /0001-karar\.md/],
  ["1Y kararında tek seçenek", (d) => yaz(d, "docs/adr/0001-karar.md", ADR("1Y", ["- **A:** a"])), /0001-karar\.md/],
  ["CLAUDE.md AGENTS.md'den farklı", (d) => yaz(d, "CLAUDE.md", "# başka\n"), /CLAUDE\.md|AGENTS\.md/],
  ["kural 7 sapmış", (d) => yaz(d, "AGENTS.md", `# AGENTS\n\n${KURALLAR.map((k) => (k.startsWith("7.") ? "7. Değiştirilmiş kural." : k)).join("\n")}\n`), /7|kural/i],
  ["ci.yml @main", (d) => yaz(d, ".github/workflows/ci.yml", "jobs:\n  k:\n    uses: AlparslanSemiz/sablonlar/.github/workflows/python-kontrol.yml@main\n"), /ci\.yml/],
  ["ci.yml etiketsiz", (d) => yaz(d, ".github/workflows/ci.yml", "jobs:\n  k:\n    uses: AlparslanSemiz/sablonlar/.github/workflows/python-kontrol.yml\n"), /ci\.yml/],
  [".copier-answers.yml yok", (d) => rmSync(join(d, ".copier-answers.yml")), /copier-answers/],
];
for (const [ad, boz, desen] of BULGU_VAKALARI) {
  test(`kabul 6: ${ad} -> ayrı satır ve çıkış 1`, () => {
    const d = mimariIskeleti();
    boz(d);
    const r = mimari(d);
    assert.equal(r.kod, 1, r.cikti);
    assert.ok(r.satirlar.some((s) => desen.test(s)), `bulgu satırı yok (${desen}):\n${r.cikti}`);
  });
}

test("kabul 6: çıkış 1 iken her bulgu ayrı satırdır (iki bozuk şey, iki satır)", () => {
  const d = mimariIskeleti();
  rmSync(join(d, "docs/MIMARI.md"));
  rmSync(join(d, ".copier-answers.yml"));
  const r = mimari(d);
  assert.equal(r.kod, 1);
  assert.ok(r.satirlar.length >= 2, r.cikti);
});

// --- Ölçüt 7: CI ------------------------------------------------------------------------
test("kabul 7: node-kontrol ve python-kontrol check_gates ve mimari_denetim'i ayrı adımda, PR'da taban karşılaştırmasıyla koşar", () => {
  for (const ad of ["node-kontrol", "python-kontrol"]) {
    const m = oku(".github", "workflows", `${ad}.yml`);
    // K36: çok adımlı mantık ci_adim.py'de; iş akışı tek satır çağrı + TABAN_DALI verir.
    assert.match(m, /run: python3 scripts\/ci_adim\.py kapi/, `${ad}: ci_adim.py kapi yok`);
    assert.match(m, /TABAN_DALI:\s*\$\{\{\s*github\.base_ref\s*\}\}/, `${ad}: TABAN_DALI yok`);
    assert.match(m, /fetch-depth:\s*0/, `${ad}: fetch-depth 0 yok`);
    const adimlar = m.split(/^\s*- (?:name|uses):/m).filter((a) => /ci_adim\.py kapi/.test(a));
    assert.equal(adimlar.length, 1, `${ad}: kapı adımı ayrı ve tek olmalı`);
  }
  const ci = oku("ortak", "betikler", "ci_adim.py");
  assert.match(ci, /check_gates\.py/, "check_gates yok");
  assert.match(ci, /mimari_denetim\.py/, "mimari_denetim yok");
  assert.match(ci, /--onceki-taban/, "--onceki-taban yok");
  assert.match(ci, /\.kapi-taban\.json/);
  for (const y of ["hono-workers", "vite-react", "astro-site", "ts-kutuphane", "hono-ssr", "python-cli"]) {
    assert.match(oku("yigin", y, "scripts", "ci_adim.py.jinja"), /include\s+'ortak\/betikler\/ci_adim\.py'/, `${y}: ci_adim.py include yok`);
  }
});

test("kabul 7: kök ci.yml ve gorev.py ortak-test Python unittest'lerini koşar", () => {
  assert.match(oku(".github", "workflows", "ci.yml"), /unittest discover/);
  const mk = oku("betikler", "gorev.py");
  assert.match(mk, /def ortak_test[\s\S]*?unittest/);
});

// --- Ölçüt 10: ADR kapı tablosu ve RISKS ------------------------------------------------
test("kabul 10: ADR 0001 kapı tablosu yeni kapıları, nursery ve Biome tam sürüm notunu yazar", () => {
  for (const yg of YIGINLAR) {
    const dizin = yol("yigin", yg, "docs", "adr");
    const adr = readdirSync(dizin).find((a) => /^0001-/.test(a));
    const m = readFileSync(join(dizin, adr), "utf8");
    assert.match(m, /\|\s*Kapı\s*\|\s*prototip\s*\|\s*urun\s*\|/, `${yg}: prototip/urun sütunları yok`);
    assert.match(m, /jscpd/, `${yg}: kopya kapısı tabloda yok`);
    assert.match(m, /karmaşıklık/i, `${yg}: karmaşıklık kapısı tabloda yok`);
    assert.match(m, /parametre/i, `${yg}: parametre kapısı tabloda yok`);
    if (TS_YIGINLARI.includes(yg)) {
      assert.match(m, /nursery/i, `${yg}: nursery notu yok`);
      assert.match(m, /2\.6\.8/, `${yg}: Biome tam sürüm notu yok`);
    }
  }
});

test("kabul 10: RISKS.md'lerde 'araçla denetlenmiyor' kalmamıştır; kalan boşluklar tarihli satırdır", () => {
  for (const yg of YIGINLAR) {
    const m = oku("yigin", yg, "RISKS.md");
    assert.ok(!/araçla denetlenmiyor/i.test(m), `${yg}: 'araçla denetlenmiyor' satırı kalmış`);
    assert.match(m, /2026-11-\d\d/, `${yg}: tarihli satır yok`);
  }
});

// --- kir regex'i '-' ile başlayabilir: grep'e -e ile verilir ------------------------------
test("kir: gorev.py kir regex'ini grep'e değil Python re.search'e verir; '--sinir' regex'i eşleşir", () => {
  const s = oku("betikler", "gorev.py");
  assert.match(s, /re\.search\(regex,/, "regex re.search ile eşleştirilmiyor");
  assert.doesNotMatch(s, /"grep"/, "grep çağrısı kalmış");
  const kir = oku("betikler", "kir", "hono-workers.boyut.py").match(/^boyut-sinir-gevsetme\|[^|]*\|(.+)$/m);
  assert.ok(kir, "hono-workers.boyut.py regex satırı yok");
  const r = spawnSync("python3", ["-B", "-c", "import re,sys; sys.exit(0 if re.search(sys.argv[1], sys.stdin.read(), re.M) else 1)", kir[1]], {
    input: "KAPI UYUMU KIRMIZI: scripts.boyut --sinir 500 > worker_kb 300 kB\n",
    encoding: "utf8",
  });
  assert.equal(r.status, 0, `re.search rc=${r.status}: ${r.stderr}`);
});
