// Kabul testleri: kök CI matrisi ve kök README (paket K), yeni ürünlerin README/ADR belgeleri.
// Yalnız kabul ölçütlerinden türetilir; makine durumuna bağlı değildir (repo yolu testin konumundan bulunur).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const oku = (...p) => readFileSync(join(KOK, ...p), "utf8");
const kombinasyonlar = () => readdirSync(join(KOK, "betikler", "kombinasyonlar")).filter((a) => a.endsWith(".yml")).map((a) => a.replace(/\.yml$/, ""));

test("kök ci.yml: matris betikler/kombinasyonlar dizininden okunur (fromJSON), elle kombinasyon listesi yok", () => {
  const ci = oku(".github", "workflows", "ci.yml");
  assert.match(ci, /fromJSON\(/, "matris fromJSON ile üretilmiyor");
  assert.match(ci, /betikler\/kombinasyonlar/, "iş kombinasyon dizinini okumuyor");
  for (const ad of kombinasyonlar()) assert.ok(!ci.includes(ad), `ci.yml kombinasyon adını elle yazıyor: ${ad}`);
  assert.ok(!/yigin:\s*\[[^\]]*hono-workers/.test(ci), "ci.yml'de elle yığın listesi kalmış");
  assert.ok(!/hono-workers/.test(/^ {2}uret:[\s\S]*?(?=^ {2}[a-z][\w-]*:)/m.exec(ci)?.[0] ?? ""), "uret işi hono'ya özgü mantık taşıyor");
  assert.match(ci, /--veri-dosyasi/, "üretim kombinasyon dosyasından yapılmıyor");
  assert.match(ci, /persist-credentials:\s*false/);
});

test("kök ci.yml: e2e işi vite-react ve astro-site urun kombinasyonları için var", () => {
  const ci = oku(".github", "workflows", "ci.yml");
  const e2e = /^ {2}e2e:[\s\S]*?(?=^ {2}[a-z][\w-]*:|(?![\s\S]))/m.exec(ci);
  assert.ok(e2e, "e2e işi yok");
  assert.match(e2e[0], /vite-react/);
  assert.match(e2e[0], /astro-site/);
  assert.match(e2e[0], /timeout-minutes:/);
});

test("kök README: astro-site, profiller/moduller/masaustu soruları, kombinasyon dizini, kir eklentileri anlatılır", () => {
  const r = oku("README.md");
  for (const [k, ne] of [
    [/astro-site/, "astro-site yığını"], [/profiller/, "profiller sorusu"], [/moduller/, "moduller sorusu"], [/masaustu/, "masaustu sorusu"],
    [/betikler\/kombinasyonlar/, "kombinasyon dizini"], [/betikler\/kir/, "kir eklentileri"], [/zamanli/, "zamanli profili"], [/\bllm\b/, "llm profili"],
    [/belge/, "belge profili"], [/blog/, "blog modülü"], [/waitlist/, "waitlist modülü"], [/alt-alan/, "alt-alan modülü"], [/make e2e/, "make e2e"],
  ])
    assert.match(r, k, `kök README'de yok: ${ne}`);
  assert.match(r, /liste/, "kir eklentisi protokolü (liste/uygula) anlatılmıyor");
});

test("kök README: secret listesi ve Alp'in elle adımları (v0.3.0 etiketi)", () => {
  const r = oku("README.md");
  for (const s of ["CLOUDFLARE_API_TOKEN", "CONTACT_TO", "TURNSTILE", "TAURI_SIGNING_PRIVATE_KEY"]) assert.match(r, new RegExp(s), `secret adı README'de yok: ${s}`);
  assert.match(r, /v0\.3\.0/);
  assert.match(r, /Alp/);
  assert.match(r, /[iİ]mzasız|[iİ]mzalanmamış/, "masaüstü imzasız sürüm uyarısı yok");
  assert.ok(!/(ghp_[A-Za-z0-9]{20,}|-----BEGIN)/.test(r), "README'de sır biçimli dizge");
});

test("kombinasyon dizini: en az 13 kombinasyon ve istenen dokuz yeni/eski kombinasyon var", () => {
  const dosyalar = kombinasyonlar();
  assert.ok(dosyalar.length >= 13, `kombinasyon sayısı ${dosyalar.length} < 13`);
  const cevaplar = dosyalar.map((a) => readFileSync(join(KOK, "betikler", "kombinasyonlar", `${a}.yml`), "utf8"));
  const var_ = (yigin, seviye, kalip) => cevaplar.some((c) => new RegExp(`^yigin: ${yigin}$`, "m").test(c) && new RegExp(`^seviye: ${seviye}$`, "m").test(c) && kalip.test(c));
  assert.ok(var_("astro-site", "prototip", { test: (c) => !/^moduller:/m.test(c) }), "astro-site prototip (modülsüz) yok");
  assert.ok(var_("astro-site", "urun", { test: (c) => ["blog", "waitlist", "alt-alan"].every((m) => c.includes(m)) }), "astro-site urun modüllü yok");
  assert.ok(var_("hono-workers", "urun", { test: (c) => c.includes("zamanli") && c.includes("llm") }), "hono urun [zamanli,llm] yok");
  assert.ok(var_("hono-workers", "prototip", /zamanli/), "hono prototip [zamanli] yok");
  assert.ok(var_("python-cli", "urun", { test: (c) => c.includes("llm") && c.includes("belge") }), "python urun [llm,belge] yok");
  assert.ok(var_("python-cli", "prototip", /llm/), "python prototip [llm] yok");
  assert.ok(var_("vite-react", "urun", /^masaustu: true$/m), "vite-react urun masaustu=true yok");
});

test("Makefile: kombinasyonlar dizinden okunur; e2e hedefi astro-site urun'ü de kapsar", () => {
  const m = oku("Makefile");
  assert.match(m, /wildcard betikler\/kombinasyonlar\/\*\.yml/);
  assert.match(m, /astro-site-urun/);
});

test("astro-site README: kendi secret adlarını (CONTACT_TO, Turnstile, Cloudflare token) ve modülleri listeler", () => {
  const r = readFileSync(join(KOK, "yigin", "astro-site", "README.md.jinja"), "utf8");
  for (const s of ["CONTACT_TO", "TURNSTILE", "CLOUDFLARE_API_TOKEN"]) assert.match(r, new RegExp(s), `astro README'de secret yok: ${s}`);
  for (const mod of ["blog", "waitlist", "alt-alan"]) assert.match(r, new RegExp(mod), `astro README'de modül yok: ${mod}`);
  assert.match(r, /Impressum/);
  assert.match(r, /fetch-depth/, "sığ klon uyarısı yok");
});

test("vite-react masaustu: ADR Tauri yerel derlemesinin kök kabulden çıkarıldığını, README imzasız uyarısını yazar", () => {
  const dizin = join(KOK, "yigin", "vite-react", "docs", "adr");
  const adr = readdirSync(dizin).filter((a) => /tauri/i.test(a)).map((a) => readFileSync(join(dizin, a), "utf8")).join("\n");
  assert.match(adr, /yerel derleme|tauri build/i);
  assert.match(adr, /kök kabul|make kontrol/i);
  assert.match(readFileSync(join(KOK, "yigin", "vite-react", "README.md.jinja"), "utf8"), /[iİ]mzasız|[iİ]mzalanmamış/);
});
