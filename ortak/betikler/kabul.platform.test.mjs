// vite-react platform katmanı, PWA ve Tauri kabuğu için kabul testleri (şablon dosyaları üzerinde,
// ağsız ve derlemesiz). Üretilen ürünün tam doğrulaması kökteki `gorev.py kontrol` (vite-react-urun ve
// vite-react-urun-masaustu kombinasyonları, kapı kırma dahil) ile yapılır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const V = join(KOK, "yigin", "vite-react");
const TAURI_DIZINI = "{% if masaustu %}src-tauri{% endif %}";
const TAURI_ADAPTORU = "{% if masaustu %}tauri{% endif %}";
const DOGRULA_YOLU = join(V, "scripts", "{% if masaustu %}tauri-dogrula.mjs{% endif %}");
const AKIS_YOLU = join(V, ".github", "workflows", "{% if masaustu %}masaustu-surum.yml{% endif %}.jinja");
const KIR = join(KOK, "betikler", "kir", "vite-react.platform.sh");
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});

const oku = (...p) => readFileSync(join(V, ...p), "utf8");
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-platform-"));
  GECICI.push(d);
  return d;
};
/** Jinja yer tutucularını ve denetim satırlarını (masaustu=true varsayımıyla) sadeleştirir. */
const duzMetin = (metin) => metin.replace(/\{%-?\s*(raw|endraw)\s*-?%\}/g, "").replace(/\{%-?[^%]*%\}/g, "").replaceAll("{{ ad }}", "urun").replaceAll("{{ paket }}", "urun");
function tumDosyalar(dizin, sonuc = []) {
  for (const ad of readdirSync(dizin)) {
    const y = join(dizin, ad);
    if (statSync(y).isDirectory()) tumDosyalar(y, sonuc);
    else sonuc.push(y);
  }
  return sonuc;
}
// Şablondaki dosya adı koşullu (`{% if masaustu %}...{% endif %}`): uzantısı Node için geçersizdir,
// bu yüzden gerçek adıyla geçici dizine kopyalanıp oradan çalıştırılır (üretilen üründeki hali).
let kopyalanan = null;
function dogrulaKopyasi() {
  if (kopyalanan === null) {
    const d = gecici();
    kopyalanan = join(d, "tauri-dogrula.mjs");
    writeFileSync(kopyalanan, readFileSync(DOGRULA_YOLU, "utf8"));
  }
  return kopyalanan;
}
const dogrulaModulu = () => import(pathToFileURL(dogrulaKopyasi()).href);

// --- Katman ve dosyalar -------------------------------------------------------------------
test("platform: portlar features'ta, web adaptörleri platform/web'de, bağlama compose.ts'te", () => {
  for (const d of ["src/features/tasks/portlar.ts", "src/platform/web/indexeddb-depo.ts", "src/platform/web/dosya.ts", "src/platform/web/bildirim.ts", "src/platform/web/sw-kayit.ts", "src/app/compose.ts", "src/app/GuncellemeBildirimi.tsx", "src/shared/surum.ts", "src/shared/surum.test.ts"])
    assert.ok(existsSync(join(V, d)), `${d} yok`);
  for (const t of ["indexeddb-depo", "dosya", "bildirim"]) assert.ok(existsSync(join(V, "src/platform/web", `${t}.test.ts`)), `${t}.test.ts yok`);
  const portlar = oku("src/features/tasks/portlar.ts");
  for (const port of ["DosyaPortu", "BildirimPortu", "KaliciDepoPortu", "GuncellemePortu"]) assert.match(portlar, new RegExp(`interface ${port}`));
  const compose = oku("src/app/compose.ts");
  assert.match(compose, /createIndexedDbTaskStore/);
  assert.match(compose, /import\.meta\.glob/, "Tauri adaptörleri glob ile yüklenmeli (web üretiminde dosya yok)");
  assert.doesNotMatch(compose, /from "\.\.\/platform\/tauri/, "compose.ts Tauri'yi statik import etmez");
});

test("platform: features/ platform'u, platform/web Tauri'yi import etmez; depcruise kuralları tanımlı", () => {
  for (const d of tumDosyalar(join(V, "src", "features")))
    assert.doesNotMatch(readFileSync(d, "utf8"), /from ["'][./]*\/platform\//, `${d}: features platform'u import ediyor`);
  for (const d of tumDosyalar(join(V, "src", "platform", "web")))
    assert.doesNotMatch(readFileSync(d, "utf8"), /platform\/tauri|\.\.\/tauri\//, `${d}: web adaptörü Tauri'yi import ediyor`);
  const cruiser = oku(".dependency-cruiser.cjs");
  for (const kural of ["features-not-to-platform", "platform-web-not-to-tauri", "platform-not-to-app"]) assert.match(cruiser, new RegExp(`name: "${kural}"`));
  assert.match(cruiser, /from: \{ path: "\^src\/features\/" \},\s*to: \{ path: "\^src\/platform\/" \}/);
  assert.match(cruiser, /from: \{ path: "\^src\/platform\/web\/" \},\s*to: \{ path: "\^src\/platform\/tauri\/" \}/);
  assert.match(cruiser, /includeOnly: "\^src\|/, "sıfır modül kapısının dayandığı includeOnly korunmalı");
});

test("PWA: manifest, service worker, surum.json, CSP yönergeleri ve build:tek'te kayıt yok", () => {
  const manifest = JSON.parse(duzMetin(oku("public/manifest.webmanifest.jinja")));
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.length > 0);
  const sw = oku("public/sw.js");
  assert.match(sw, /\/\*SURUM\*\/[^]*\/\*SON\*\//);
  assert.match(sw, /\/\*DOSYALAR\*\/[^]*\/\*SON\*\//);
  assert.doesNotMatch(sw, /\bskipWaiting\(\)[^]{0,40}install/, "skipWaiting install içinde çağrılmaz");
  assert.match(sw, /"ATLA"/, "güncelleme yalnız kullanıcı onayıyla (ATLA iletisi)");
  const html = oku("index.html.jinja");
  assert.match(html, /manifest-src 'self'; worker-src 'self'/);
  assert.match(html, /rel="manifest"/);
  const kayit = oku("src/platform/web/sw-kayit.ts");
  assert.match(kayit, /import\.meta\.env\.MODE !== "tek"/, "tek dosya derlemesinde kayıt yok");
  const vite = oku("vite.config.ts.jinja");
  assert.match(vite, /publicDir: tek \? false : "public"/);
  assert.match(vite, /name: "sw-onbellek"/);
  assert.match(vite, /name: "surum-dogrula"/);
});

test("min_version: surum.json geçerli ve package.json sürümüyle aynı; surum.ts saf (G/Ç yok)", () => {
  const bilgi = JSON.parse(oku("public/surum.json.jinja"));
  const paket = JSON.parse(duzMetin(oku("package.json.jinja")));
  assert.equal(bilgi.version, paket.version);
  assert.match(bilgi.min_version, /^\d+\.\d+\.\d+$/);
  assert.doesNotMatch(oku("src/shared/surum.ts"), /\b(fetch|window|document|localStorage|node:)/, "surum.ts saf olmalı");
  assert.ok(existsSync(join(V, "e2e/cevrimdisi.spec.ts")));
  assert.match(oku("e2e/cevrimdisi.spec.ts"), /setOffline\(true\)/, "ağ kapalı açılış testi");
});

// --- Tauri kabuğu -------------------------------------------------------------------------
test("tauri: dosyalar yalnız masaustu=true üretiminde (ad koşullu), web üretimine sızmaz", () => {
  for (const d of [`${TAURI_DIZINI}/Cargo.toml.jinja`, `${TAURI_DIZINI}/tauri.conf.json.jinja`, `${TAURI_DIZINI}/build.rs`, `${TAURI_DIZINI}/src/main.rs`, `${TAURI_DIZINI}/src/lib.rs`, `${TAURI_DIZINI}/capabilities/default.json`, `src/platform/${TAURI_ADAPTORU}/depo.ts`, `src/platform/${TAURI_ADAPTORU}/guncelleyici.ts`, `src/platform/${TAURI_ADAPTORU}/tauri.test.ts`, "scripts/{% if masaustu %}tauri-dogrula.test.mjs{% endif %}", "docs/adr/{% if masaustu %}0010-tauri-kabugu.md{% endif %}.jinja"])
    assert.ok(existsSync(join(V, d)), `${d} yok`);
  assert.ok(existsSync(AKIS_YOLU), "masaustu-surum.yml şablonu yok");
  const pj = oku("package.json.jinja");
  assert.match(pj, /\{%-? if masaustu %\}\s*"@tauri-apps\/api"/);
  assert.match(pj, /npm run tauri-test && npm run tauri-dogrula/, "tauri-dogrula npm run kontrol içinde");
  const kilit = oku("package-lock.json.jinja");
  assert.match(kilit, /\{%-? if masaustu %\}[^]*node_modules\/@tauri-apps\/plugin-updater/);
  assert.equal(kilit.match(/node_modules\/@tauri-apps\/plugin-updater"/g)?.length, 1);
});

test("tauri: yapılandırma yer tutucu pubkey ve https uç nokta taşır; kabuk ince, dar izinli", () => {
  const ayar = JSON.parse(duzMetin(oku(TAURI_DIZINI, "tauri.conf.json.jinja")));
  assert.match(ayar.plugins.updater.pubkey, /‹/, "pubkey şablonda yer tutucu olmalı (gerçek anahtar yok)");
  assert.ok(ayar.plugins.updater.endpoints.every((u) => u.startsWith("https://")));
  assert.equal(ayar.bundle.createUpdaterArtifacts, true);
  const yetki = JSON.parse(oku(TAURI_DIZINI, "capabilities", "default.json"));
  assert.deepEqual(yetki.permissions, ["core:default", "updater:allow-check", "updater:allow-download-and-install", "process:allow-restart"]);
  const cargo = oku(TAURI_DIZINI, "Cargo.toml.jinja");
  assert.match(cargo, /tauri-plugin-updater/);
  assert.doesNotMatch(cargo, /tauri-plugin-(fs|shell|http|dialog)/, "geniş eklenti yok");
  assert.match(oku(TAURI_DIZINI, "src", "lib.rs"), /tauri_plugin_updater::Builder/);
});

test("tauri: dogrula betiği şablon dosyalarından kurulan kökte geçer, yayın modunda yer tutucuyu yakalar", async () => {
  const { dogrula } = await dogrulaModulu();
  const d = gecici();
  const koy = (hedef, kaynak) => {
    mkdirSync(dirname(join(d, hedef)), { recursive: true });
    writeFileSync(join(d, hedef), duzMetin(readFileSync(kaynak, "utf8")));
  };
  koy("src-tauri/tauri.conf.json", join(V, TAURI_DIZINI, "tauri.conf.json.jinja"));
  koy("src-tauri/capabilities/default.json", join(V, TAURI_DIZINI, "capabilities", "default.json"));
  koy("src-tauri/Cargo.toml", join(V, TAURI_DIZINI, "Cargo.toml.jinja"));
  koy("src-tauri/src/lib.rs", join(V, TAURI_DIZINI, "src", "lib.rs"));
  koy("package.json", join(V, "package.json.jinja"));
  koy(".github/workflows/masaustu-surum.yml", AKIS_YOLU);
  assert.deepEqual(dogrula(d), []);
  assert.match(dogrula(d, { yayin: true }).join("\n"), /updater\.pubkey yer tutucu/);
  const betik = spawnSync(process.execPath, [dogrulaKopyasi(), "--kok", d], { encoding: "utf8", timeout: 60_000 });
  assert.equal(betik.status, 0, betik.stdout + betik.stderr);
});

test("tauri: iş akışı etiketle, 3 işletim sistemi, SHA256SUMS/.sig/latest.json; imza anahtarı yalnız secrets'tan", async () => {
  const { anahtarKullanimBulgulari } = await dogrulaModulu();
  const metin = duzMetin(readFileSync(AKIS_YOLU, "utf8"));
  assert.match(metin, /on:\s*\n\s+push:\s*\n\s+tags:/, "yalnız etiketle tetiklenir");
  assert.doesNotMatch(metin, /pull_request|workflow_dispatch|branches:/);
  for (const os of ["ubuntu-22.04", "windows-latest", "macos-latest"]) assert.ok(metin.includes(os), os);
  for (const hedef of ["aarch64-apple-darwin", "x86_64-apple-darwin"]) assert.ok(metin.includes(hedef), hedef);
  for (const parca of ["SHA256SUMS", "latest.json", ".sig", "tauri-apps/tauri-action@", "releaseDraft: true"]) assert.ok(metin.includes(parca), parca);
  assert.match(metin, /tauri-apps\/tauri-action@[0-9a-f]{40}\b/, "tauri-action SHA'ya sabit");
  assert.match(metin, /persist-credentials: false/);
  // İmza anahtarının geçtiği her satır `secrets.` bağlamından okur; başka hiçbir yerde düz geçmez.
  const gecenler = metin.split("\n").filter((s) => s.includes("TAURI_SIGNING_PRIVATE_KEY"));
  assert.ok(gecenler.length >= 2, "iki secret (anahtar ve parola) okunmalı");
  assert.deepEqual(anahtarKullanimBulgulari(metin, "masaustu-surum.yml"), []);
  for (const satir of gecenler) assert.match(satir, /^\s*TAURI_SIGNING_PRIVATE_KEY(_PASSWORD)?: \$\{\{ secrets\.TAURI_SIGNING_PRIVATE_KEY(_PASSWORD)? \}\}\s*$/, satir);
  assert.doesNotMatch(metin, /vars\.TAURI_SIGNING|inputs\.TAURI_SIGNING|echo[^\n]*TAURI_SIGNING/);
  // Kendi kendini sınar: düz metin ve vars bağlamı yakalanır.
  assert.notDeepEqual(anahtarKullanimBulgulari(metin.replace("secrets.TAURI_SIGNING_PRIVATE_KEY }}", "vars.TAURI_SIGNING_PRIVATE_KEY }}"), "x.yml"), []);
  assert.notDeepEqual(anahtarKullanimBulgulari("      TAURI_SIGNING_PRIVATE_KEY: abc\n", "x.yml"), []);
});

test("tauri: ADR ve README: yerel derleme kök kabulde yok, imzasız sürüm uyarısı, secret adları", () => {
  const adr = readFileSync(join(V, "docs", "adr", "{% if masaustu %}0010-tauri-kabugu.md{% endif %}.jinja"), "utf8");
  assert.match(adr, /kök kabulde yerel Tauri derlemesi YOK/);
  assert.match(adr, /tauri-dogrula/);
  assert.match(adr, /[Rr]esmî `tauri-plugin-updater`/);
  assert.match(oku("docs/adr/0009-platform-katmani-ve-pwa.md"), /features ↛ platform/);
  const readme = oku("README.md.jinja");
  assert.match(readme, /İmzasız sürüm uyarısı/);
  assert.match(readme, /SmartScreen/);
  assert.match(readme, /Gatekeeper/);
  for (const ad of ["TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD", "TAURI_UPDATER_PUBKEY"]) assert.ok(readme.includes(ad), `README ${ad} adını listelemiyor`);
});

// --- Sır ve kişisel bilgi ------------------------------------------------------------------
test("platform dosyalarında sır ya da gerçek kişisel bilgi yok (anahtar gövdesi, e-posta, gerçek kimlik)", () => {
  const dosyalar = [...tumDosyalar(V)].filter((y) => !/package-lock\.json\.jinja$/.test(y));
  for (const y of dosyalar) {
    const metin = readFileSync(y, "utf8");
    assert.doesNotMatch(metin, /RW(?![A-Za-z0-9+/]{0,10}A{20})[A-Za-z0-9+/]{50,}/, `${y}: minisign anahtarına benzer metin (yalnız 'AAAA...' kurgusal dolgu serbest)`);
    assert.doesNotMatch(metin, /BEGIN [A-Z ]*PRIVATE KEY/, `${y}: özel anahtar`);
    assert.doesNotMatch(metin, /[A-Za-z0-9._%+-]+@(?!\d+x\.)(?!example\.|.*\.invalid)[A-Za-z0-9-]+\.[A-Za-z]{2,}/, `${y}: gerçek e-posta deseni`);
  }
});

// --- Kapı kırma eklentisi ve kombinasyon -------------------------------------------------------
function kirListesi(masaustu) {
  const d = gecici();
  writeFileSync(join(d, ".copier-answers.yml"), `_commit: v0.0.1\nyigin: vite-react\nseviye: urun\nmasaustu: ${masaustu}\n`);
  const r = spawnSync("bash", [KIR, "liste", d], { encoding: "utf8", timeout: 60_000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split("\n").filter(Boolean).map((s) => s.split("|"));
}

test("kir eklentisi: platform kapıları her üründe, Tauri kapıları yalnız masaustu=true'da; regex zorunlu", () => {
  const web = kirListesi("false").map((s) => s[0]);
  for (const ad of ["features-platform", "web-tauri", "min-version", "surum-uyumsuz"]) assert.ok(web.includes(ad), `${ad} listede yok`);
  assert.ok(!web.some((a) => a.startsWith("tauri-")), "web üründe Tauri kapısı listelenmemeli");
  const tauri = kirListesi("true");
  const adlar = tauri.map((s) => s[0]);
  for (const ad of ["tauri-pubkey-bozuk", "tauri-endpoint-http", "tauri-izin-genis", "tauri-anahtar-duz-metin"]) assert.ok(adlar.includes(ad), `${ad} listede yok`);
  for (const [ad, komut, ...regex] of tauri) assert.ok(ad && komut && regex.join("|"), `${ad}: ad|komut|regex eksik`);
  const kural = Object.fromEntries(tauri.map(([a, k, r]) => [a, { komut: k, regex: r }]));
  assert.equal(kural["features-platform"].regex, "features-not-to-platform");
  assert.equal(kural["web-tauri"].regex, "platform-web-not-to-tauri");
  assert.match(kural["tauri-endpoint-http"].komut, /tauri-dogrula\.mjs/);
});

test("kombinasyon: vite-react-urun-masaustu.yml masaustu=true ile vite-react urun üretir", () => {
  const metin = readFileSync(join(KOK, "betikler", "kombinasyonlar", "vite-react-urun-masaustu.yml"), "utf8");
  assert.match(metin, /^yigin: vite-react$/m);
  assert.match(metin, /^seviye: urun$/m);
  assert.match(metin, /^masaustu: true$/m);
  assert.ok(existsSync(join(KOK, "betikler", "kombinasyonlar", "vite-react-urun.yml")), "web kombinasyonu da kalır");
});
