// Kabul testleri: sürüm v0.4.0 (copier.yml, CHANGELOG, README), önceki sürümden güncelleme adımı
// (betikler/gorev.py), günlük duman iş akışı, üretilen kurallar metni. Yalnız kabul
// ölçütlerinden türetilir; makine durumuna bağlı değildir (repo yolu testin konumundan bulunur).
// Güncelleme adımının gerçek koşusu (copier, geçici klon) kökteki `python3 betikler/gorev.py kontrol` ile doğrulanır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const oku = (...p) => readFileSync(join(KOK, ...p), "utf8");

// --- Ölçüt 12: copier.yml, CHANGELOG, README ---------------------------------------------------
test("12: copier.yml ci_surum öntanımlısı v0.6.0 (iş akışları scripts/arac.py ve ci_adim.py ister)", () => {
  const y = oku("copier.yml");
  const blok = /^ci_surum:\n([\s\S]*?)(?=^\S)/m.exec(y)?.[1] ?? "";
  assert.match(blok, /default:\s*v0\.6\.0\b/);
  assert.doesNotMatch(blok, /v0\.3\.0/);
});

test("12: copier.yml _message_after_update kontrol görevini söyler; _migrations boş liste ve yorumlu örnek", () => {
  const y = oku("copier.yml");
  const mesaj = /^_message_after_update:\s*([\s\S]*?)(?=^\S)/m.exec(y)?.[1] ?? "";
  assert.match(mesaj, /npm run kontrol/);
  assert.match(mesaj, /scripts\.gorev kontrol/);
  assert.match(mesaj, /tipler/, "tip farkında npm run tipler");
  assert.match(mesaj, /openapi/, "openapi farkında openapi:yaz");
  assert.match(y, /^_migrations:\s*\[\]\s*$/m, "_migrations boş liste olmalı");
  assert.match(y, /^#.*_migrations|^# *- /m, "yorumlu örnek iskelet");
  const yorumlu = y.split("\n").filter((s) => /^#/.test(s) && /(command|working_directory|version|when)/.test(s));
  assert.ok(yorumlu.length >= 1, "yorumlu migrations örneğinde command/version alanı yok");
});

test("12: kökte CHANGELOG.md v0.1.0 ... v0.4.0 sürümlerini sırayla anlatır", () => {
  assert.ok(existsSync(join(KOK, "CHANGELOG.md")), "CHANGELOG.md yok");
  const c = oku("CHANGELOG.md");
  const sirasi = ["v0.4.0", "v0.3.0", "v0.2.0", "v0.1.0"].map((s) => c.search(new RegExp(`^#{1,3} .*${s.replace(/\./g, "\\.")}`, "m")));
  assert.ok(sirasi.every((i) => i >= 0), `başlık eksik: ${sirasi}`);
  assert.deepEqual([...sirasi].sort((a, b) => a - b), sirasi, "yeniden eskiye sıralı olmalı");
  const v04 = c.slice(sirasi[0], sirasi[1]);
  for (const k of [/zizmor/i, /oasdiff/i, /size-limit/i, /import-linter|acyclic_siblings/i, /deptry/i, /wrangler types|worker-configuration/i, /çakışma|kalıntı/i])
    assert.match(v04, k, `v0.4.0 girdisinde yok: ${k}`);
});

test("12: README v0.4.0'ı, yeni kapıları, elle 'git tag v0.4.0' adımını ve etiket-ci notunu anlatır", () => {
  const r = oku("README.md");
  assert.match(r, /v0\.4\.0/);
  assert.match(r, /git tag v0\.4\.0/);
  assert.match(r, /etiket atılana kadar[^\n]*v0\.4\.0[^\n]*(ürün CI|çözülemez|çekemez)/i);
  for (const [k, ne] of [
    [/zizmor/i, "zizmor"], [/oasdiff/i, "oasdiff"], [/size-limit/i, "size-limit"], [/deptry/i, "deptry"], [/wrangler types|worker-configuration/i, "worker tipleri"],
    [/CHANGELOG/, "CHANGELOG"], [/import-linter/i, "import-linter"], [/dependency-cruiser|depcruise/i, "depcruise"], [/duman/i, "duman iş akışı"],
    [/_migrations/, "_migrations (--trust gerekçesi)"], [/--trust/, "--trust"], [/arac\.py/, "arac.py"],
  ])
    assert.match(r, k, `README'de yok: ${ne}`);
  assert.ok(!/(ghp_[A-Za-z0-9]{20,}|-----BEGIN)/.test(r), "README'de sır biçimli dizge");
});

// --- Ölçüt 13: gorev.py 'onceki' adımı (statik; gerçek koşu kökteki kontrol görevinde) ---------------
test("13: gorev.py 'onceki' adımı tanımlı, öntanımlı adımlarda, son etiketi KOK'tan okur; KOK'ta etiket oluşturmaz", () => {
  const s = oku("betikler", "gorev.py");
  const sozdizimi = spawnSync("python3", ["-B", "-c", "import ast,sys; ast.parse(open(sys.argv[1], encoding='utf-8').read())", join(KOK, "betikler", "gorev.py")], { encoding: "utf8", timeout: 30_000 });
  assert.equal(sozdizimi.status, 0, sozdizimi.stderr);
  assert.match(s, /VARSAYILAN_ADIMLAR = "[^"]*\bonceki\b[^"]*"/, "onceki öntanımlı adımlarda değil");
  assert.match(s, /def onceki_dene/);
  assert.match(s, /"tag", "--sort=-v:refname"/, "son etiket tag --sort=-v:refname ile bulunur");
  assert.match(s, /ci_surum/, "çalışma ağacı ci_surum etiketiyle işaretlenir");
  assert.match(s, /_commit/, "_commit denetimi");
  assert.match(s, /\.rej/, ".rej denetimi");
  assert.match(s, /atla/i, "etiket yoksa ya da eşitse mesajla atlanır");
  // KOK'ta etiket oluşturan komut yok: "tag" ekleyen çağrılar yalnız şablon kopyasında ya da geçici klonda çalışır.
  for (const satir of s.split("\n")) {
    if (!/"tag"/.test(satir) || /--sort|--list|^\s*#/.test(satir)) continue;
    assert.match(satir, /git_zorunlu\((self\.sablon|klon),/, `etiket yalnız şablon kopyasında ya da geçici klonda atılmalı: ${satir.trim()}`);
  }
});

test("13: 'guncelle' adımı npm update ya da uv lock --upgrade + uv sync ile en yeni bağımlılıkları kurar", () => {
  const s = oku("betikler", "gorev.py");
  assert.match(s, /guncelle/);
  assert.match(s, /"npm", "update"/);
  assert.match(s, /"lock", "--upgrade"/);
  assert.match(s, /"uv", "sync"/);
});

// --- Ölçüt 14: duman.yml ------------------------------------------------------------------------
test("14: duman.yml yalnız schedule ve workflow_dispatch ile tetiklenir; pull_request/push yok", () => {
  const yol = join(".github", "workflows", "duman.yml");
  assert.ok(existsSync(join(KOK, yol)), "duman.yml yok");
  const m = oku(yol);
  const on = /^on:\n([\s\S]*?)(?=^\S)/m.exec(m)?.[1] ?? "";
  const tetikler = [...on.matchAll(/^ {2}([a-z_]+):/gm)].map((e) => e[1]).sort();
  assert.deepEqual(tetikler, ["schedule", "workflow_dispatch"]);
  assert.doesNotMatch(m, /pull_request|^\s*push:/m);
  assert.match(m, /cron:/);
});

test("14: duman.yml kombinasyon matrisini dizinden okur, en yeni bağımlılıklarla üretir, kontrol koşar; hatayı iş kırmızısıyla bildirir", () => {
  const m = oku(".github", "workflows", "duman.yml");
  assert.match(m, /betikler\/kombinasyonlar/);
  assert.match(m, /fromJSON\(/);
  assert.match(m, /guncelle/);
  assert.match(m, /gorev\.py/);
  assert.match(m, /--veri-dosyasi/);
  assert.match(m, /--adim[^\n]*kontrol/);
  assert.doesNotMatch(m, /continue-on-error:\s*true/, "hata sessizce yutulmaz");
  assert.match(m, /timeout-minutes:/);
  assert.match(m, /persist-credentials:\s*false/);
  assert.match(m, /^permissions:\n\s+contents: read/m);
});

// --- Ölçüt 17: üretilen kurallar metni ----------------------------------------------------------
test("17: kurallar.md.jinja 'Araçla denetim' tablosu kural 5 ve 8'in aracını söyler; 'elle denetlenir' kalmaz; 11 kural satırı sürer", () => {
  const k = oku("ortak", "kurallar.md.jinja");
  assert.match(k, /Araçla denetim/);
  assert.doesNotMatch(k, /elle denetlen/i);
  const tablo = k.slice(k.search(/Araçla denetim/));
  assert.match(tablo, /\b5\b/);
  assert.match(tablo, /\b8\b/);
  assert.match(tablo, /zod/i, "kural 5: zod ile ayrıştırma");
  assert.match(tablo, /dependency-cruiser|depcruise/i);
  assert.match(tablo, /import-linter/i);
  const kurallar = k.split("\n").filter((s) => /^\d{1,2}\. /.test(s));
  assert.equal(kurallar.length, 11, "11 kural satırı değişmemeli");
  assert.match(kurallar[4], /^5\. Girdi kenarda şemayla ayrıştırılır/);
  assert.match(kurallar[7], /^8\. Bağlama \(kompozisyon\) tek yerde yapılır\.$/);
});

// --- Ölçüt 18: Renovate yok ---------------------------------------------------------------------
test("18: Renovate yapılandırması yok (kök ve şablonlar)", () => {
  const adaylar = [];
  const tara = (d) => {
    for (const ad of readdirSync(join(KOK, d))) {
      if (ad === ".git" || ad === "node_modules") continue;
      const yol = join(d, ad);
      if (statSync(join(KOK, yol)).isDirectory()) tara(yol);
      else if (/renovate/i.test(ad)) adaylar.push(yol);
    }
  };
  tara(".");
  assert.deepEqual(adaylar, []);
  assert.ok(!existsSync(join(KOK, ".github", "renovate.json")));
});
