// Kabul testleri: astro-site SEO/i18n/yasal (A2), Worker güvenliği ve iletişim formu (A3), modüller ve e2e (A4).
// Yalnız kabul ölçütlerinden ve paket sözleşmesinden (dosya yolları, kir eklentisi protokolü) türetilir: uygulamanın
// içi okunmaz, dışarıdan görünen davranış ve üretilen ürünün biçimi denetlenir. Makine durumuna bağlı değildir
// (repo yolu testin konumundan bulunur, yazılanlar mkdtemp altındadır, alt süreçlere zaman aşımı verilir).
// Üründe gerçek derleme/test (npm ci, astro build, vitest, Playwright) kökteki `python3 betikler/gorev.py kontrol` ve `... e2e` ile koşar.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const ASTRO = join(KOK, "yigin", "astro-site");
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-astro-icerik-"));
  GECICI.push(d);
  return d;
};
const kos = (komut, args, secenek = {}) => spawnSync(komut, args, { encoding: "utf8", timeout: 120_000, ...secenek });

function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(readFileSync(join(KOK, "copier.yml"), "utf8"));
  return ["uvx", `copier@${s[1]}`];
}
let sablonDizini = null;
function sablon() {
  if (sablonDizini) return sablonDizini;
  sablonDizini = gecici();
  cpSync(join(KOK, "copier.yml"), join(sablonDizini, "copier.yml"));
  cpSync(join(KOK, "ortak"), join(sablonDizini, "ortak"), { recursive: true });
  for (const y of ["astro-site", "hono-workers", "python-cli"]) cpSync(join(KOK, "yigin", y), join(sablonDizini, "yigin", y), { recursive: true });
  return sablonDizini;
}
const KURGUSAL = "site_sorumlu: Kurgusal Ornek Sirketi\nsite_adres: Ornek Sokak 1, 00000 Ornek Sehir, Ornekland\nalan_adi: ornek-urun.example.com\n";
function uret(yigin, seviye, ek = "") {
  const cikti = join(gecici(), "urun");
  const veri = join(gecici(), "veri.yml");
  writeFileSync(veri, `yigin: ${yigin}\nseviye: ${seviye}\n${ek}`);
  const [komut, ...arg] = copierKomutu();
  const r = kos(komut, [...arg, "copy", "--defaults", "--data-file", veri, sablon(), cikti]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return cikti;
}
const onbellek = new Map();
const astro = (seviye, moduller = "") => {
  const anahtar = `${seviye}/${moduller}`;
  if (!onbellek.has(anahtar)) onbellek.set(anahtar, uret("astro-site", seviye, KURGUSAL + (moduller ? `moduller: [${moduller}]\n` : "")));
  return onbellek.get(anahtar);
};
const MODULLER = "blog, waitlist, alt-alan";
const varMi = (urun, ...p) => existsSync(join(urun, ...p));
const oku = (urun, ...p) => readFileSync(join(urun, ...p), "utf8");
function tumDosyalar(dizin, sonuc = []) {
  for (const ad of readdirSync(dizin, { withFileTypes: true })) {
    if ([".git", "node_modules", "dist", ".astro"].includes(ad.name)) continue;
    const y = join(dizin, ad.name);
    if (ad.isDirectory()) tumDosyalar(y, sonuc);
    else sonuc.push(y);
  }
  return sonuc;
}
const kaynaklar = (urun, alt) => tumDosyalar(join(urun, alt)).filter((d) => !/\.test\.tsx?$/.test(d));
// Kaynak birleştirilmiş metin (testler hariç): kalıp aramaları için.
const birlesik = (urun, ...altlar) => altlar.flatMap((a) => kaynaklar(urun, a)).map((d) => readFileSync(d, "utf8")).join("\n");

// --- A2: i18n, SEO, yasal sayfalar ---------------------------------------------------------------
const A2_DOSYALAR = [
  "src/i18n/tr.ts", "src/i18n/en.ts", "src/i18n/de.ts", "src/i18n/index.ts", "src/i18n/index.test.ts",
  "src/layouts/Taban.astro", "src/components/Seo.astro", "src/components/IletisimFormu.astro", "src/assets/og.png",
  "src/pages/index.astro", "src/pages/404.astro", "src/pages/sitemap.xml.ts", "src/pages/robots.txt.ts",
  "src/pages/[dil]/index.astro", "src/pages/[dil]/iletisim.astro", "src/pages/[dil]/impressum.astro", "src/pages/[dil]/datenschutz.astro",
  "src/lib/seo.ts", "src/lib/seo.test.ts", "src/lib/sitemap.ts", "src/lib/sitemap.test.ts", "src/lib/git-tarih.ts", "src/lib/git-tarih.test.ts",
  "src/lib/site.ts", "tests/seo/dist.test.ts", "docs/adr/0003-seo-ve-i18n.md",
];

test("A2: ürün i18n, SEO, sayfa, sitemap ve robots dosyalarını her seviyede taşır", () => {
  for (const seviye of ["prototip", "urun"]) {
    const urun = astro(seviye);
    for (const d of A2_DOSYALAR) assert.ok(varMi(urun, d), `${seviye}: dosya yok: ${d}`);
  }
});

test("A2: tr tip kaynağıdır; en ve de `satisfies` ile eksik anahtarda tip kapısını kırar", () => {
  const urun = astro("prototip");
  assert.ok(!/satisfies/.test(oku(urun, "src/i18n/tr.ts")), "tr tip kaynağı olmalı, satisfies kullanmamalı");
  for (const dil of ["en", "de"]) assert.match(oku(urun, `src/i18n/${dil}.ts`), /satisfies/, `${dil}.ts satisfies kullanmıyor`);
  const idx = oku(urun, "src/i18n/index.ts");
  for (const dil of ["tr", "en", "de"]) assert.match(idx, new RegExp(`\\b${dil}\\b`));
});

test("A2: Seo bileşeni canonical, hreflang + x-default, OG/Twitter ve JSON-LD üretir; Taban onu kullanır", () => {
  const urun = astro("prototip");
  const seo = oku(urun, "src/components/Seo.astro") + oku(urun, "src/lib/seo.ts");
  for (const k of [/canonical/, /hreflang/, /x-default/, /og:image/, /og:title/, /twitter:card/, /application\/ld\+json/])
    assert.match(seo, k, `SEO çıktısında yok: ${k}`);
  assert.match(oku(urun, "src/layouts/Taban.astro"), /Seo/, "Taban layout Seo bileşenini kullanmıyor");
  assert.ok(birlesik(urun, "src").includes("astro:assets"), "OG görseli astro:assets üzerinden işlenmiyor");
});

test("A2: Impressum ve Datenschutz noindex; sayfalar 3 dilde /[dil]/ altında; yasal metin site.config.json'dan", () => {
  const urun = astro("prototip");
  for (const s of ["impressum", "datenschutz"]) {
    const m = oku(urun, `src/pages/[dil]/${s}.astro`);
    assert.match(m, /noindex/i, `${s}: noindex yok`);
    assert.match(m, /site\.config|yasal/i, `${s}: yasal bilgi yapılandırmadan okunmuyor`);
  }
  assert.match(oku(urun, "src/pages/[dil]/iletisim.astro") + oku(urun, "src/components/IletisimFormu.astro"), /\/api\/iletisim/);
  assert.match(oku(urun, "src/components/IletisimFormu.astro"), /noscript/i, "noscript yolu yok");
  assert.match(oku(urun, "src/components/IletisimFormu.astro"), /honeypot|gizli|hidden/i, "honeypot alanı yok");
  assert.match(oku(urun, "src/pages/robots.txt.ts"), /Sitemap/i);
});

test("A2: sitemap lastmod git tarihinden; CI=true ve sığ klonda kırılır; git yoksa lastmod yazılmaz (testli)", () => {
  const urun = astro("prototip");
  const t = oku(urun, "src/lib/git-tarih.test.ts");
  assert.match(t, /shallow|sığ|sig/i, "sığ klon testi yok");
  assert.match(t, /\bCI\b/, "CI=true testi yok");
  assert.match(t, /git yok|git bulunamad|ENOENT|git-yok/i, "git yoksa davranışı testli değil");
  const g = oku(urun, "src/lib/git-tarih.ts");
  assert.match(g, /fetch-depth/, "sığ klon hata mesajı fetch-depth: 0'ı söylemiyor");
  const sm = oku(urun, "src/lib/sitemap.test.ts");
  assert.match(sm, /noindex/i, "sitemap testi noindex sayfaları denetlemiyor");
  assert.match(sm, /lastmod/);
});

test("A2: SEO testi derlenmiş dist'te ölçütleri doğrular; eşikler esikler.toml'dan, sabit sayı yok", () => {
  const urun = astro("urun");
  const t = oku(urun, "tests/seo/dist.test.ts");
  for (const k of [/canonical/, /hreflang/, /x-default/, /og:image/, /JSON\.parse/, /ld\+json/, /noindex/, /robots\.txt/, /sitemap/, /lastmod/])
    assert.match(t, k, `dist.test.ts: ${k} denetlenmiyor`);
  assert.match(t, /seo_title/, "title eşiği esikler.toml'dan okunmuyor");
  assert.match(t, /seo_aciklama/, "description eşiği esikler.toml'dan okunmuyor");
  assert.ok(!/<=\s*60\b|>\s*60\b|<=\s*160\b/.test(t), "eşik sayısı testte sabit yazılmış");
  assert.match(t, /<script(?![^>]*src)|satır içi|inline/i, "dist'te satır içi script denetimi yok");
  assert.match(oku(urun, "package.json"), /"kontrol":[^\n]*build[^\n]*test/);
});

test("A2: ADR 0003 SEO ve i18n kararını yazar; kir/astro-site.seo.py eklentisi seçime göre senaryo basar", () => {
  const urun = astro("prototip");
  assert.match(oku(urun, "docs/adr/0003-seo-ve-i18n.md"), /hreflang[\s\S]*lastmod|lastmod[\s\S]*hreflang/i);
  const liste = ekliste("astro-site.seo.py", "yigin: astro-site\nseviye: urun\nmoduller: []\n");
  assert.notEqual(liste.trim(), "", "seo eklentisi boş");
  for (const [desen, ne] of [[/i18n|ceviri|anahtar/i, "eksik i18n anahtarı"], [/title|baslik/i, "title>60"], [/sitemap|noindex/i, "noindex/sitemap"], [/satir-ici|inline|script/i, "satır içi script"]])
    assert.match(liste.split("\n").map((s) => s.split("|")[0]).join("\n"), desen, `seo kir senaryosu yok: ${ne}`);
});

// --- Kir eklentisi yardımcısı -----------------------------------------------------------------------
function ekliste(betik, answers) {
  const d = gecici();
  writeFileSync(join(d, ".copier-answers.yml"), answers);
  const yol = join(KOK, "betikler", "kir", betik);
  assert.ok(existsSync(yol), `kir eklentisi yok: ${betik}`);
  const r = kos("python3", [yol, "liste", d]);
  assert.equal(r.status, 0, r.stderr);
  for (const s of r.stdout.split("\n").filter(Boolean)) assert.equal(s.split("|").length >= 3, true, `ad|komut|regex değil: ${s}`);
  return r.stdout;
}

// --- A3: Worker güvenliği ve iletişim ucu ------------------------------------------------------------
const A3_DOSYALAR = [
  "worker/index.ts", "worker/env.ts", "worker/guvenlik.ts", "worker/guvenlik.test.ts", "worker/core/yanit.ts",
  "worker/core/iletisim.ts", "worker/core/iletisim.test.ts", "worker/iletisim/adaptorler.ts", "worker/iletisim/ucu.ts",
  "worker/iletisim/ucu.test.ts", "worker/cloudflare-email.d.ts", "wrangler.jsonc", ".dev.vars.example", "test/env.d.ts",
  "docs/adr/0004-worker-guvenlik-ve-form.md",
];

test("A3: Worker dosyaları ve testleri var; çekirdek saf (yalnız göreli import, G/Ç yok)", () => {
  const urun = astro("prototip");
  for (const d of A3_DOSYALAR) assert.ok(varMi(urun, d), `dosya yok: ${d}`);
  for (const k of ["worker/core/yanit.ts", "worker/core/iletisim.ts"]) {
    const m = oku(urun, k);
    for (const [, hedef] of m.matchAll(/^\s*(?:import|export)[^;]*?from\s+["']([^"']+)["']/gm)) assert.match(hedef, /^\.\/[\w-]+$/, `${k}: çekirdek dışına import ${hedef}`);
    assert.ok(!/\b(fetch|process|require)\(/.test(m), `${k}: G/Ç çağrısı`);
  }
});

test("A3: güvenlik başlıkları ve CSP: frame-ancestors none, HSTS, nosniff, Referrer/Permissions-Policy, çerez yok", () => {
  const urun = astro("prototip");
  const g = oku(urun, "worker/guvenlik.ts");
  for (const k of [/frame-ancestors 'none'/, /Strict-Transport-Security/i, /nosniff/, /Referrer-Policy/i, /Permissions-Policy/i, /Content-Security-Policy/i, /challenges\.cloudflare\.com/, /cloudflareinsights\.com/])
    assert.match(g, k, `guvenlik.ts: ${k} yok`);
  assert.ok(!/script-src[^;`'"]*'unsafe-inline'/.test(g), "CSP script-src unsafe-inline içeriyor");
  assert.ok(!/\.(set|append)\(\s*["']set-cookie|["']set-cookie["']\s*:/i.test(birlesik(urun, "worker")), "worker Set-Cookie yazıyor (çerezsiz site)");
  const t = oku(urun, "worker/guvenlik.test.ts");
  assert.match(t, /statik|assets|ASSETS/i, "başlıklar statik varlıklarda denenmiyor");
  assert.match(t, /set-cookie/i, "çerez başlığı yok testi yok");
});

test("A3: iletişim formu portları ve testleri (Turnstile, honeypot, hız sınırı, CONTACT_TO, 303)", () => {
  const urun = astro("prototip");
  const kod = birlesik(urun, "worker");
  for (const port of ["TurnstileDogrulayici", "Postaci", "HizSiniri"]) assert.match(kod, new RegExp(`\\b${port}\\b`), `port yok: ${port}`);
  const t = oku(urun, "worker/iletisim/ucu.test.ts") + oku(urun, "worker/core/iletisim.test.ts");
  for (const k of [/Turnstile/i, /honeypot/i, /hız|hiz|rate/i, /CONTACT_TO/, /\b303\b/, /send_email|Postaci|postaci/])
    assert.match(t, k, `iletişim testlerinde yok: ${k}`);
  assert.ok(!/\bfetch\(/.test(t), "iletişim testi doğrudan fetch çağırıyor (ağ sahte ile değiştirilmeli)");
  assert.match(oku(urun, "worker/index.ts"), /\/api\/iletisim/);
});

test("A3: wrangler bağlamaları ve .dev.vars.example yalnız ad; gerçek kimlik ve değer yok", () => {
  const urun = astro("prototip");
  const w = oku(urun, "wrangler.jsonc");
  for (const k of [/send_email/, /ratelimit/i, /"assets"/]) assert.match(w, k, `wrangler: ${k} yok`);
  assert.ok(!/"CONTACT_TO"\s*:/.test(w), "CONTACT_TO wrangler vars'ında değer olarak yazılmış (secret olmalı)");
  assert.match(w, /CONTACT_TO/, "secret adı yorumda anılmıyor");
  assert.ok(!/"account_id"\s*:\s*"[0-9a-f]{32}"/.test(w) && !/"database_id"\s*:\s*"[0-9a-f-]{36}"/.test(w), "gerçek kimlik biçimi");
  const dv = oku(urun, ".dev.vars.example");
  assert.match(dv, /CONTACT_TO/);
  assert.match(dv, /TURNSTILE/);
  for (const s of dv.split("\n").filter((x) => x.trim() && !x.startsWith("#"))) assert.match(s, /^[A-Z][A-Z0-9_]*=(development|test|1x0000000000000000000000000000000AA)?$/, `değer içeren satır: ${s.replace(/=.*/, "=…")}`);
});

test("A3: ADR 0004 isolate'lar arası hız sınırının best-effort olduğunu yazar; kir/astro-site.worker.py senaryoları", () => {
  const urun = astro("prototip");
  const adr = oku(urun, "docs/adr/0004-worker-guvenlik-ve-form.md");
  assert.match(adr, /isolate/i);
  assert.match(adr, /best-effort/i);
  const adlar = ekliste("astro-site.worker.py", "yigin: astro-site\nseviye: urun\nmoduller: []\n").split("\n").map((s) => s.split("|")[0]).join("\n");
  assert.match(adlar, /csp|frame-ancestors/i, "CSP frame-ancestors kırma senaryosu yok");
  assert.match(adlar, /honeypot/i, "honeypot kırma senaryosu yok");
});

// --- A4: modüller ve e2e ------------------------------------------------------------------------------
const BLOG = ["src/content.config.ts", "src/content/blog/tr/ilk-yazi.md", "src/content/blog/en/ilk-yazi.md", "src/content/blog/de/ilk-yazi.md", "src/pages/[dil]/blog/index.astro", "src/pages/[dil]/blog/[slug].astro", "src/pages/[dil]/rss.xml.ts"];
const BEKLEME = ["src/pages/[dil]/bekleme.astro", "worker/bekleme/core.ts", "worker/bekleme/core.test.ts", "worker/bekleme/d1-depo.ts", "worker/bekleme/ucu.ts", "worker/bekleme/ucu.test.ts", "worker/bekleme/temizlik.ts", "worker/bekleme/temizlik.test.ts", "migrations/0001_create_bekleme.sql"];

test("A4: modülsüz prototipte blog/waitlist/alt-alan dosyası ve bağlaması yok", () => {
  const urun = astro("prototip");
  for (const d of [...BLOG.slice(1), ...BEKLEME]) assert.ok(!varMi(urun, d), `modülsüz üründe var: ${d}`);
  assert.ok(!varMi(urun, "src/content/blog"), "blog içerik dizini koşulsuz üretiliyor");
  const w = oku(urun, "wrangler.jsonc");
  assert.ok(!/d1_databases|jurisdiction|crons/.test(w), "wrangler modülsüz üründe D1/cron taşıyor");
  assert.ok(!/"pattern":\s*"app\./.test(w), "wrangler modülsüz üründe alt alan route'u taşıyor");
});

test("A4: blog + waitlist + alt-alan ürünü modül dosyalarını, D1 AB jurisdiction'ını ve alt alanı üretir", () => {
  const urun = astro("urun", MODULLER);
  for (const d of [...BLOG, ...BEKLEME, "docs/adr/0005-moduller.md"]) assert.ok(varMi(urun, d), `dosya yok: ${d}`);
  for (const dil of ["tr", "en", "de"]) assert.match(oku(urun, `src/content/blog/${dil}/ilk-yazi.md`), /^---[\s\S]+---/);
  const w = oku(urun, "wrangler.jsonc");
  assert.match(w, /d1_databases/);
  assert.match(w, /"jurisdiction"\s*:\s*"eu"/);
  assert.match(w, /custom_domain/);
  assert.match(w, /app\.ornek-urun\.example\.com/, "alt alan {{alt_alan}}.{{alan_adi}} değil");
  assert.match(oku(urun, "worker/index.ts"), /scheduled/, "onaysız kayıt temizliği için scheduled yok");
  assert.match(oku(urun, "migrations/0001_create_bekleme.sql"), /create table/i);
});

test("A4: waitlist Turnstile, çift onay, abonelikten çıkma/silme ve süreli temizlik testli; ödeme kodu yok", () => {
  const urun = astro("urun", MODULLER);
  const t = oku(urun, "worker/bekleme/ucu.test.ts") + oku(urun, "worker/bekleme/core.test.ts");
  for (const k of [/Turnstile/i, /onay/i, /çık|cik|unsubscribe|abonelik/i, /sil|delete/i]) assert.match(t, k, `bekleme testlerinde yok: ${k}`);
  assert.match(oku(urun, "worker/bekleme/temizlik.test.ts"), /onaysız|onaysiz|süre|sure|expire/i);
  const kod = birlesik(urun, "worker", "src");
  assert.ok(!/stripe|paypal|iyzico|checkout\.session|payment_intent/i.test(kod), "ödeme kodu var");
});

test("A4: blog RSS saf fonksiyon + testli; SEO testi blog sayfalarını da kapsar; modül yoksa içerik karışmaz", () => {
  const urun = astro("urun", MODULLER);
  const rss = readdirSync(join(urun, "src", "lib")).filter((a) => a.startsWith("rss"));
  assert.ok(rss.includes("rss.ts") && rss.includes("rss.test.ts"), "rss.ts ve rss.test.ts yok");
  assert.match(oku(urun, "src/lib/rss.test.ts"), /<rss|<channel|<item/);
  assert.match(oku(urun, "tests/seo/dist.test.ts"), /dosyalar\(DIST/, "SEO testi dist'teki bütün sayfaları gezmiyor (blog dahil)");
});

test("A4: e2e testleri JS kapalı gezinti, axe ve iletişim formu (honeypot görünmez) için üründe var", () => {
  const urun = astro("urun", MODULLER);
  for (const d of ["e2e/js-kapali.spec.ts", "e2e/erisilebilirlik.spec.ts", "e2e/iletisim.spec.ts", "playwright.config.ts"]) assert.ok(varMi(urun, d), `dosya yok: ${d}`);
  const js = oku(urun, "e2e/js-kapali.spec.ts");
  assert.match(js, /javaScriptEnabled:\s*false/);
  for (const dil of ["tr", "en", "de"]) assert.match(js, new RegExp(dil), `JS kapalı gezinti ${dil} dilini kapsamıyor`);
  assert.match(js, /impressum/i);
  assert.match(js, /datenschutz/i);
  assert.match(oku(urun, "e2e/erisilebilirlik.spec.ts"), /@axe-core\/playwright/);
  const f = oku(urun, "e2e/iletisim.spec.ts");
  assert.match(f, /toBeVisible/);
  assert.match(f, /toBeHidden|not\.toBeVisible/, "honeypot görünmez denetimi yok");
});

test("A4: kombinasyon astro-site-urun üç modülü taşır; moduller kir eklentisi seçime göre boş ya da dolu", () => {
  const k = readFileSync(join(KOK, "betikler", "kombinasyonlar", "astro-site-urun.yml"), "utf8");
  assert.match(k, /^moduller:\s*\n(\s+- (blog|waitlist|alt-alan)\n?){3}/m);
  assert.equal(ekliste("astro-site.moduller.py", "yigin: astro-site\nseviye: urun\nmoduller: []\n").trim(), "");
  const dolu = ekliste("astro-site.moduller.py", `yigin: astro-site\nseviye: urun\nmoduller:\n  - blog\n  - waitlist\n  - alt-alan\nalt_alan: app\n`);
  assert.ok(dolu.split("\n").filter(Boolean).length >= 3, "modül kir senaryoları az");
  assert.match(dolu, /rss|blog/i);
  assert.match(dolu, /bekleme|waitlist|turnstile|onay/i);
});

// --- Mimari denetim: wrangler kimliği ve e-posta (ölçüt 10), sır/kişisel bilgi (ölçüt 13) -----------------
function mimari(urun) {
  return kos("python3", [join(urun, "scripts", "mimari_denetim.py"), "--repo", urun]);
}
function kopya(urun) {
  const d = join(gecici(), "kopya");
  cpSync(urun, d, { recursive: true });
  return d;
}

test("mimari_denetim: doldurulmuş astro ürünü yeşil; wrangler'a gerçek account_id/database_id ve gerçek e-posta girince kırmızı", () => {
  const temiz = astro("urun", MODULLER);
  const yesil = mimari(temiz);
  assert.equal(yesil.status, 0, yesil.stdout);
  const ekle = (urun, dosya, metin) => writeFileSync(join(urun, dosya), `${varMi(urun, dosya) ? oku(urun, dosya) : ""}\n${metin}\n`);
  const a = kopya(temiz);
  ekle(a, "wrangler.toml", 'account_id = "0123456789abcdef0123456789abcdef"');
  const ra = mimari(a);
  assert.equal(ra.status, 1, ra.stdout);
  assert.match(ra.stdout, /account_id yer tutucu değil/);
  const d = kopya(temiz);
  ekle(d, "wrangler.toml", 'database_id = "0a1b2c3d-4e5f-6789-abcd-ef0123456789"');
  const rd = mimari(d);
  assert.equal(rd.status, 1, rd.stdout);
  assert.match(rd.stdout, /database_id yer tutucu değil/);
  const e = kopya(temiz);
  mkdirSync(join(e, "docs"), { recursive: true });
  writeFileSync(join(e, "docs", "iletisim-notu.md"), `Bize ${["ali", "gercek-firma.com"].join("@")} adresinden ulaşın.\n`);
  const re = mimari(e);
  assert.equal(re.status, 1, re.stdout);
  assert.match(re.stdout, /gerçek e-posta deseni/);
});

test("astro ürünü: sır biçimli dizge, gerçek e-posta ve yer tutucu yasal alan yok (kombinasyon cevaplarıyla)", () => {
  const urun = astro("urun", MODULLER);
  const sirDeseni = /(ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-[A-Za-z0-9]{32,}|xox[bp]-[A-Za-z0-9-]{20,}|[0-9]{8,10}:AA[A-Za-z0-9_-]{30,})/;
  const adaylar = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b/g;
  const kurgusal = /(^|\.)example(\.|$)|\.(invalid|test|localhost)$|^ornek|^v?\d+(\.\d+)+$|^[a-z]+\.(github\.com)$/i;
  for (const d of tumDosyalar(urun)) {
    if (/package-lock\.json$|\.png$/.test(d)) continue;
    const m = readFileSync(d, "utf8");
    assert.ok(!sirDeseni.test(m), `sır biçimli dizge: ${d}`);
    const gercek = [...m.matchAll(adaylar)].map((e) => e[1]).filter((alan) => !kurgusal.test(alan ?? ""));
    assert.deepEqual(gercek, [], `gerçek e-posta deseni: ${d}`);
  }
  const cfg = JSON.parse(oku(urun, "site.config.json"));
  assert.ok(!JSON.stringify(cfg).includes("‹"), "doldurulmuş üründe yer tutucu kaldı");
});

test("profiller hono/python lock dosyalarını değiştirmez: profilli ve profilsiz üretimde kilit aynı", () => {
  const cifter = [["hono-workers", "package-lock.json", "profiller: [zamanli, llm]\n"], ["python-cli", "uv.lock", "profiller: [llm, belge]\n"], ["hono-workers", "package.json", "profiller: [zamanli, llm]\n"]];
  for (const [yigin, kilit, profil] of cifter) {
    const bos = uret(yigin, "prototip", "");
    const dolu = uret(yigin, "prototip", profil);
    if (kilit === "package.json") {
      const ba = JSON.parse(oku(bos, kilit)), bd = JSON.parse(oku(dolu, kilit));
      assert.deepEqual(bd.dependencies, ba.dependencies, `${yigin}: profil bağımlılık ekledi`);
      assert.deepEqual(bd.devDependencies, ba.devDependencies, `${yigin}: profil devBağımlılık ekledi`);
    } else {
      assert.equal(oku(dolu, kilit).replace(/^name = .*$/m, ""), oku(bos, kilit).replace(/^name = .*$/m, ""), `${yigin}: ${kilit} profille değişti`);
    }
  }
});

test("hono-workers: CPU sınırı ve hesap başına 5 cron notu README ya da ADR'de", () => {
  const urun = uret("hono-workers", "urun", "profiller: [zamanli]\n");
  const metin = tumDosyalar(urun).filter((d) => /\.md$/.test(d)).map((d) => readFileSync(d, "utf8")).join("\n");
  assert.match(metin, /CPU/);
  assert.match(metin, /5 cron|beş cron|5 cron trigger|hesap başına 5/i);
});
