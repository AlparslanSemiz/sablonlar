// TS yığınlarının (hono-workers, vite-react, astro-site) mimari kural kabulü: .dependency-cruiser.cjs
// yapılandırmaları şablon dosyaları üzerinde, ağsız ve depcruise çalıştırmadan sınanır. Gerçek çalıştırma
// (iskelet temiz, her kural bilerek kırılınca kırmızı) kök `gorev.py kontrol`un kir adımındadır
// (betikler/kir/<yigin>.mimari.sh); burada kural şekli, kalıp isabeti, kir senaryolarının varlığı ve ADR'ler.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});

const YIGINLAR = {
  "hono-workers": {
    adr: "0010-mimari-kurallar-arac.md",
    adaptor: "adaptor-yalniz-baglama-noktasindan",
    cozulemeyen: "cozulemeyen-modul-yok",
    yetim: { ad: "yetim-modul-yok", severity: "error" },
    dongu: "dongu-yok",
    klasor: "dongu-yok-klasor",
    sanal: ["cloudflare:workers"],
    // kir senaryolarının kapsaması gereken kural adları ve ürün iskeleti dosyaları
    kirKurallari: ["adaptor-yalniz-baglama-noktasindan", "cozulemeyen-modul-yok", "yetim-modul-yok", "routes-zod-ister", "dongu-yok", "dongu-yok-klasor"],
    iskelet: ["src/shared/ids.ts", "src/platform/app-env.ts", "src/features/links/routes.ts", "src/features/links/d1-store.ts"],
  },
  "vite-react": {
    adr: "0011-mimari-kurallar-arac.md",
    adaptor: "adapters-only-from-compose",
    cozulemeyen: "no-unresolvable",
    yetim: { ad: "no-orphans", severity: "error" },
    dongu: "no-circular",
    klasor: "no-circular-folders",
    sanal: ["virtual:pwa-register"],
    kirKurallari: ["adapters-only-from-compose", "no-unresolvable", "no-orphans", "no-circular", "no-circular-folders"],
    iskelet: ["src/shared/ids.ts", "src/app/App.tsx", "src/app/ErrorBoundary.tsx", "src/platform/web/bildirim.ts"],
  },
  "astro-site": {
    adr: "0006-mimari-kurallar-arac.md",
    adaptor: "adaptor-yalniz-baglama-noktasindan",
    cozulemeyen: "cozulemeyen-modul-yok",
    yetim: { ad: "yetim-modul-yok", severity: "warn" },
    dongu: "dongu-yok",
    klasor: "dongu-yok-klasor",
    sanal: ["astro:content", "cloudflare:workers"],
    kirKurallari: ["adaptor-yalniz-baglama-noktasindan", "cozulemeyen-modul-yok", "dongu-yok", "dongu-yok-klasor"],
    iskelet: ["worker/guvenlik.ts", "worker/iletisim/adaptorler.ts", "worker/core/yanit.ts"],
  },
  "hono-ssr": {
    adr: "0005-mimari-kurallar-arac.md",
    adaptor: "adaptor-yalniz-baglama-noktasindan",
    cozulemeyen: "cozulemeyen-modul-yok",
    yetim: { ad: "yetim-modul-yok", severity: "error" },
    dongu: "dongu-yok",
    klasor: "dongu-yok-klasor",
    sanal: ["cloudflare:workers"],
    kirKurallari: ["adaptor-yalniz-baglama-noktasindan", "cozulemeyen-modul-yok", "yetim-modul-yok", "routes-zod-ister", "gorunum-saf", "dongu-yok", "dongu-yok-klasor"],
    iskelet: ["src/shared/ids.ts", "src/platform/app-env.ts", "src/features/notlar/routes.tsx", "src/features/notlar/sayfalar.tsx", "src/features/notlar/d1-depo.ts"],
  },
};

const yapilandirma = (yigin) => require(join(KOK, "yigin", yigin, ".dependency-cruiser.cjs"));
const kurallar = (yigin) => {
  const c = yapilandirma(yigin);
  return [...c.forbidden, ...(c.required ?? [])];
};
const kural = (yigin, ad) => {
  const k = kurallar(yigin).find((r) => r.name === ad);
  assert.ok(k, `${yigin}: '${ad}' kuralı yok`);
  return k;
};
/** depcruise kalıbı (dize ya da dize listesi) yolla eşleşir mi (kalıplar `$1` geri başvurusu içermeyen RegExp'tir). */
const esles = (kalip, yol) => [kalip].flat().some((k) => new RegExp(k).test(yol));
/** forbidden kuralının (path/pathNot) bir bağımlılığı ihlal sayıp saymadığı. */
function ihlal(r, from, to) {
  const f = r.from ?? {};
  const t = r.to ?? {};
  if (f.path && !esles(f.path, from)) return false;
  if (f.pathNot && esles(f.pathNot, from)) return false;
  if (t.path && !esles(t.path, to)) return false;
  if (t.pathNot && esles(t.pathNot, to)) return false;
  return true;
}

for (const yigin of Object.keys(YIGINLAR)) {
  test(`${yigin}: her kuralın (forbidden ve required) adı eşsiz, comment'i düzeltme yönü veriyor`, () => {
    const hepsi = kurallar(yigin);
    const adlar = hepsi.map((r) => r.name);
    assert.equal(new Set(adlar).size, adlar.length, `kural adları eşsiz değil: ${adlar}`);
    for (const r of hepsi) {
      assert.ok(typeof r.comment === "string" && r.comment.trim().length >= 40, `${yigin}/${r.name}: comment yok ya da kısa`);
      assert.match(r.comment, /Düzeltme:/, `${yigin}/${r.name}: comment düzeltme yönü vermiyor ('Düzeltme: ...')`);
      assert.ok(["error", "warn"].includes(r.severity), `${yigin}/${r.name}: severity error/warn olmalı`);
    }
  });

  test(`${yigin}: kural 8 adaptör kuralı yalnız bağlama noktasını ve testleri dışlar`, () => {
    const r = kural(yigin, YIGINLAR[yigin].adaptor);
    assert.equal(r.severity, "error");
    assert.ok(r.from.pathNot, "from.pathNot (bağlama noktası + testler) yok");
    assert.match(r.comment, /kural 8/);
  });

  test(`${yigin}: couldNotResolve error, sanal modüller pathNot ile dışlı`, () => {
    const r = kural(yigin, YIGINLAR[yigin].cozulemeyen);
    assert.equal(r.severity, "error");
    assert.equal(r.to.couldNotResolve, true);
    for (const sanal of YIGINLAR[yigin].sanal) assert.ok(esles(r.to.pathNot, sanal), `${sanal} dışlanmamış`);
    assert.ok(!esles(r.to.pathNot, "./yok-boyle-dosya"), "göreli çözülemeyen import dışlanmamalı");
    assert.ok(!esles(r.to.pathNot, "lodash"), "paket adı dışlanmamalı");
  });

  test(`${yigin}: no-orphans test, d.ts ve yapılandırmayı dışlar; düzeyi ADR'deki gibi`, () => {
    const { ad, severity } = YIGINLAR[yigin].yetim;
    const r = kural(yigin, ad);
    assert.equal(r.severity, severity);
    assert.equal(r.from.orphan, true);
    for (const dislanan of ["src/a.test.ts", "src/a.spec.tsx", "src/env.d.ts", "worker-configuration.d.ts", "vitest.config.ts", "vite.config.ts", ".dependency-cruiser.cjs"])
      assert.ok(esles(r.from.pathNot, dislanan), `${dislanan} yetim denetiminden dışlanmalı`);
    for (const dahil of ["src/shared/ids.ts", "src/features/links/core.ts", "worker/core/yanit.ts"])
      assert.ok(!esles(r.from.pathNot, dahil), `${dahil} yetim denetiminde olmalı`);
  });

  test(`${yigin}: circular kuralı hem modül hem klasör kapsamında`, () => {
    const modul = kural(yigin, YIGINLAR[yigin].dongu);
    assert.equal(modul.to.circular, true);
    assert.equal(modul.scope, undefined);
    const klasor = kural(yigin, YIGINLAR[yigin].klasor);
    assert.equal(klasor.to.circular, true);
    assert.equal(klasor.scope, "folder");
    assert.equal(klasor.severity, "error");
  });
}

// --- Kural 8 kalıpları: gerçek iskelet yolları üzerinde -----------------------------------------
test("hono-workers: adaptörleri yalnız src/index.ts import eder, testler muaf", () => {
  const r = kural("hono-workers", "adaptor-yalniz-baglama-noktasindan");
  for (const adaptor of ["src/features/links/d1-store.ts", "src/features/llm/d1-butce.ts", "src/features/zamanli/bildirim.ts", "src/features/llm/saglayici-http.ts"]) {
    assert.ok(ihlal(r, "src/features/links/routes.ts", adaptor), `routes.ts -> ${adaptor} ihlal olmalı`);
    assert.ok(ihlal(r, "src/features/links/use-cases.ts", adaptor), `use-cases.ts -> ${adaptor} ihlal olmalı`);
    assert.ok(!ihlal(r, "src/index.ts", adaptor), `index.ts -> ${adaptor} serbest olmalı`);
    assert.ok(!ihlal(r, "src/features/links/routes.test.ts", adaptor), "testler muaf");
  }
  for (const ic of ["src/features/links/core.ts", "src/features/links/routes.ts", "src/features/links/use-cases.ts", "src/features/llm/istemler.ts", "src/features/llm/sema.ts"])
    assert.ok(!ihlal(r, "src/features/links/use-cases.ts", ic), `${ic} adaptör sayılmamalı`);
});

test("hono-workers: routes.ts zod ya da @hono/zod-openapi'ye bağlı olmalı (required)", () => {
  const c = yapilandirma("hono-workers");
  assert.equal(c.required.length, 1);
  const r = c.required[0];
  assert.equal(r.name, "routes-zod-ister");
  assert.equal(r.severity, "error");
  assert.match(r.comment, /kural 5/);
  assert.ok(esles(r.module.path, "src/features/links/routes.ts"));
  assert.ok(esles(r.module.path, "src/features/zamanli/routes.ts"));
  assert.ok(!esles(r.module.path, "src/features/links/routes.test.ts"));
  assert.ok(!esles(r.module.path, "src/features/links/use-cases.ts"));
  assert.ok(esles(r.to.path, "node_modules/zod/index.js"));
  assert.ok(esles(r.to.path, "node_modules/@hono/zod-openapi/dist/index.js"));
  assert.ok(!esles(r.to.path, "node_modules/hono/dist/index.js"), "yalnız hono zod yerine geçmez");
});

test("vite-react: platform ve *-store.ts yalnız src/app/compose.ts'ten, platform kendi içinde serbest", () => {
  const r = kural("vite-react", "adapters-only-from-compose");
  const adaptorler = ["src/platform/web/bildirim.ts", "src/platform/tauri/depo.ts", "src/features/tasks/local-storage-store.ts"];
  for (const a of adaptorler) {
    assert.ok(ihlal(r, "src/app/App.tsx", a), `App.tsx -> ${a} ihlal olmalı`);
    assert.ok(ihlal(r, "src/features/tasks/components/TaskList.tsx", a), `components -> ${a} ihlal olmalı`);
    assert.ok(ihlal(r, "src/shared/ids.ts", a), `shared -> ${a} ihlal olmalı`);
    assert.ok(!ihlal(r, "src/app/compose.ts", a), `compose.ts -> ${a} serbest olmalı`);
    assert.ok(!ihlal(r, "src/features/tasks/local-storage-store.test.ts", a), "testler muaf");
  }
  assert.ok(!ihlal(r, "src/platform/web/indexeddb-depo.ts", "src/platform/web/bildirim.ts"), "platform içi serbest");
  for (const ic of ["src/features/tasks/core.ts", "src/features/tasks/portlar.ts", "src/shared/ids.ts"])
    assert.ok(!ihlal(r, "src/app/App.tsx", ic), `${ic} adaptör sayılmamalı`);
});

test("astro-site: adaptörleri yalnız worker/index.ts ve uç dosyaları (ucu, temizlik) import eder", () => {
  const r = kural("astro-site", "adaptor-yalniz-baglama-noktasindan");
  for (const a of ["worker/iletisim/adaptorler.ts", "worker/bekleme/d1-depo.ts"]) {
    for (const kotu of ["worker/guvenlik.ts", "worker/core/iletisim.ts", "worker/bekleme/core.ts", "worker/env.ts"])
      assert.ok(ihlal(r, kotu, a), `${kotu} -> ${a} ihlal olmalı`);
    for (const iyi of ["worker/index.ts", "worker/iletisim/ucu.ts", "worker/bekleme/ucu.ts", "worker/bekleme/temizlik.ts", "worker/bekleme/ucu.test.ts"])
      assert.ok(!ihlal(r, iyi, a), `${iyi} -> ${a} serbest olmalı`);
  }
  for (const ic of ["worker/core/iletisim.ts", "worker/core/yanit.ts", "worker/bekleme/core.ts", "worker/guvenlik.ts"])
    assert.ok(!ihlal(r, "worker/guvenlik.ts", ic), `${ic} adaptör sayılmamalı`);
});

test("astro-site: zod bağımlılığı ve required kuralı yok; gerekçe ADR'de", () => {
  const c = yapilandirma("astro-site");
  assert.ok(!c.required || c.required.length === 0);
  const adr = readFileSync(join(KOK, "yigin", "astro-site", "docs", "adr", YIGINLAR["astro-site"].adr), "utf8");
  assert.match(adr, /required[\s\S]*zod|zod[\s\S]*required/);
  assert.match(adr, /worker\/core\/iletisim\.ts/);
  const paket = readFileSync(join(KOK, "yigin", "astro-site", "package.json.jinja"), "utf8");
  assert.doesNotMatch(paket, /"zod"/, "astro-site'ta zod olmadığı varsayımıyla yazılan ADR bozuldu: kuralı ekle");
});

// --- ADR'ler ------------------------------------------------------------------------------------
for (const [yigin, bilgi] of Object.entries(YIGINLAR)) {
  test(`${yigin}: ${bilgi.adr} biçimi, ≥2 seçenek ve kural adları`, () => {
    const yol = join(KOK, "yigin", yigin, "docs", "adr", bilgi.adr);
    assert.ok(existsSync(yol), `${yol} yok`);
    const metin = readFileSync(yol, "utf8");
    const satirlar = metin.split("\n");
    assert.match(satirlar[0], /^# \d{4}: /);
    assert.ok(satirlar.some((s) => s.startsWith("Durum:")));
    assert.ok(satirlar.includes("Kapı: 1Y"));
    for (const b of ["## Bağlam", "## Karar", "## Değerlendirilen seçenekler"]) assert.ok(satirlar.includes(b), `${b} yok`);
    const bas = satirlar.indexOf("## Değerlendirilen seçenekler");
    const sonraki = satirlar.findIndex((s, i) => i > bas && s.startsWith("## "));
    const secenek = satirlar.slice(bas + 1, sonraki).filter((s) => s.startsWith("- "));
    assert.ok(secenek.length >= 2, `en az 2 seçenek olmalı: ${secenek.length}`);
    for (const ad of [bilgi.adaptor, bilgi.cozulemeyen, bilgi.yetim.ad, bilgi.klasor]) assert.ok(metin.includes(`\`${ad}\``), `ADR '${ad}' kuralını anmıyor`);
    assert.match(metin, /no-orphans/);
    assert.match(metin, bilgi.yetim.severity === "warn" ? /UYARI|`warn`/ : /hata/i);
  });
}

// --- kir/<yigin>.mimari.sh ------------------------------------------------------------------------
function urunIskeleti(yigin) {
  const d = mkdtempSync(join(tmpdir(), "kabul-mimari-"));
  GECICI.push(d);
  writeFileSync(join(d, ".copier-answers.yml"), `yigin: ${yigin}\nseviye: urun\n`);
  for (const f of YIGINLAR[yigin].iskelet) {
    mkdirSync(dirname(join(d, f)), { recursive: true });
    writeFileSync(join(d, f), "export const x = 1;\n");
  }
  mkdirSync(join(d, "src", "platform"), { recursive: true });
  mkdirSync(join(d, "worker", "core"), { recursive: true });
  mkdirSync(join(d, "worker", "iletisim"), { recursive: true });
  const git = (...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: d, encoding: "utf8" });
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "ilk", "--allow-empty");
  return { d, git };
}
/** `ad|komut|regex`: ilk iki '|' alan ayırır, kalanı regex'tir (içinde '|' olabilir). */
function satirAyir(satir) {
  const [ad, komut, ...regex] = satir.split("|");
  return [ad, komut, regex.join("|")];
}
// Mimari kir betiği .sh (eski) ya da .py (K36 sonrası) olabilir; yorumlayıcı uzantıdan seçilir.
const betik = (yigin) => {
  const py = join(KOK, "betikler", "kir", `${yigin}.mimari.py`);
  return existsSync(py) ? py : join(KOK, "betikler", "kir", `${yigin}.mimari.sh`);
};
const calistir = (b, ...a) => spawnSync(b.endsWith(".py") ? "python3" : "bash", [b, ...a], { encoding: "utf8" });

for (const yigin of Object.keys(YIGINLAR)) {
  test(`${yigin}.mimari.sh: her yeni kural için senaryo var, regex kural adı, üç alan dolu`, () => {
    const { d } = urunIskeleti(yigin);
    const s = calistir(betik(yigin), "liste", d);
    assert.equal(s.status, 0, s.stderr);
    const satirlar = s.stdout.split("\n").filter(Boolean).map(satirAyir);
    assert.ok(satirlar.length >= YIGINLAR[yigin].kirKurallari.length);
    for (const [ad, komut, regex] of satirlar) {
      assert.ok(ad && komut && regex, `satır ad|komut|regex değil: ${ad}`);
      assert.equal(komut, "npm run sinir");
    }
    const regexler = satirlar.map((l) => l[2]);
    for (const k of YIGINLAR[yigin].kirKurallari) assert.ok(regexler.some((r) => r.startsWith(`${k}: `) || r.startsWith(`${k}:`)), `'${k}' kuralı için regex'i kural adıyla başlayan senaryo yok`);
    const adlar = satirlar.map((l) => l[0]);
    assert.equal(new Set(adlar).size, adlar.length);
  });

  test(`${yigin}.mimari.sh: başka yığının ürününde boş liste; bilinmeyen senaryo reddedilir`, () => {
    const baska = yigin === "hono-workers" ? "vite-react" : "hono-workers";
    const { d } = urunIskeleti(baska);
    assert.equal(calistir(betik(yigin), "liste", d).stdout, "");
    const { d: bu } = urunIskeleti(yigin);
    assert.notEqual(calistir(betik(yigin), "uygula", "yok-boyle-senaryo", bu).status, 0);
  });

  test(`${yigin}.mimari.sh: her senaryo üründe değişiklik üretir`, () => {
    const { d: liste } = urunIskeleti(yigin);
    const adlar = calistir(betik(yigin), "liste", liste).stdout.split("\n").filter(Boolean).map((l) => satirAyir(l)[0]);
    for (const ad of adlar) {
      const { d, git } = urunIskeleti(yigin);
      const s = calistir(betik(yigin), "uygula", ad, d);
      assert.equal(s.status, 0, `${ad}: ${s.stderr}`);
      assert.notEqual(git("status", "--porcelain").stdout.trim(), "", `${ad}: değişiklik yok`);
    }
  });
}
