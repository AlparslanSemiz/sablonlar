// Kabul testleri: ts-kutuphane yığını (npm paketi) ve mcp profili. copier ile gerçek render (ağ yok,
// npm kurulumu yok); kurulum, kontrol ve paket doğrulama kökteki `gorev.py kontrol --kombinasyon` ile koşar.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const KOK = fileURLToPath(new URL("../../", import.meta.url));
const YIGIN = join(KOK, "yigin", "ts-kutuphane");
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "kabul-tsk-"));
  GECICI.push(d);
  return d;
};
const kos = (komut, args) => spawnSync(komut, args, { encoding: "utf8", timeout: 120_000 });
const oku = (...p) => readFileSync(join(...p), "utf8");
const json = (...p) => JSON.parse(oku(...p));

function copierKomutu() {
  if (process.env.COPIER) return process.env.COPIER.split(" ");
  const s = /^_min_copier_version:\s*"?(\d+\.\d+\.\d+)/m.exec(oku(KOK, "copier.yml"));
  return ["uvx", `copier@${s[1]}`];
}
const SABLON = (() => {
  let d = null;
  return () => {
    if (d) return d;
    d = gecici();
    cpSync(join(KOK, "copier.yml"), join(d, "copier.yml"));
    cpSync(join(KOK, "ortak"), join(d, "ortak"), { recursive: true });
    cpSync(YIGIN, join(d, "yigin", "ts-kutuphane"), { recursive: true });
    return d;
  };
})();
const onbellek = new Map();
function uret(ek = "") {
  if (onbellek.has(ek)) return onbellek.get(ek);
  const cikti = join(gecici(), "urun");
  const veri = join(gecici(), "veri.yml");
  writeFileSync(veri, `yigin: ts-kutuphane\nseviye: prototip\nad: ornek-paket\n${ek}`);
  const [komut, ...arg] = copierKomutu();
  const r = kos(komut, [...arg, "copy", "--defaults", "--data-file", veri, SABLON(), cikti]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  onbellek.set(ek, cikti);
  return cikti;
}
const MCP = "profiller: [mcp]\n";

test("ts-kutuphane: yalnız ESM paket; exports types+default, files dist, sideEffects false, private değil", () => {
  const pj = json(uret(), "package.json");
  assert.equal(pj.type, "module");
  assert.equal(pj.sideEffects, false);
  assert.ok(!pj.private, "yayımlanan paket private olamaz");
  assert.deepEqual(pj.exports["."], { types: "./dist/index.d.ts", default: "./dist/index.js" });
  assert.equal(pj.exports["./package.json"], "./package.json");
  assert.ok(pj.files.includes("dist"));
  assert.equal(pj.bin, undefined, "mcp'siz pakette bin yok");
  assert.deepEqual(pj.dependencies, {}, "mcp'siz kütüphanenin çalışma anı bağımlılığı yok");
});

test("ts-kutuphane: kontrol paket doğrulamayla (tsc derleme + publint --strict + attw esm-only) biter", () => {
  const pj = json(uret(), "package.json");
  assert.match(pj.scripts.kontrol, /^node scripts\/kontrol\.ts kapi iz .* paket$/);
  assert.match(pj.scripts.paket, /^npm run build && /);
  assert.match(pj.scripts.build, /tsc -p tsconfig\.build\.json/);
  assert.match(pj.scripts.paket, /publint --strict/);
  assert.match(pj.scripts.paket, /attw --pack \. --profile esm-only/);
  assert.match(pj.scripts["yayin:dene"], /npm publish --dry-run/);
  for (const [ad, komut] of Object.entries(pj.scripts))
    if (/npm publish(?! --dry-run)/.test(komut)) assert.fail(`${ad}: gerçek yayın betikte olamaz`);
});

test("ts-kutuphane: yayin.yml yalnız elle (workflow_dispatch), id-token yalnız iş düzeyinde, onay girdisi", () => {
  const y = oku(uret(), ".github", "workflows", "yayin.yml");
  const on = /^on:\n([\s\S]*?)\n\S/m.exec(y)[1];
  assert.match(on, /workflow_dispatch:/);
  assert.doesNotMatch(on, /push:|pull_request|schedule|release/, "yayın kendiliğinden tetiklenmemeli");
  assert.match(y, /^permissions:\n {2}contents: read\n/m);
  assert.match(y, /^ {6}id-token: write$/m);
  assert.doesNotMatch(y.replace(/^\s*#.*$/gm, ""), /NPM_TOKEN|NODE_AUTH_TOKEN/, "trusted publishing: token yok");
  assert.match(y, /SURUM: \$\{\{ inputs\.surum \}\}/, "girdi env ile verilir (şablon enjeksiyonu yok)");
  assert.ok(!existsSync(join(uret("deploy: false\n"), ".github", "workflows", "yayin.yml")), "deploy hayırken yayin.yml yok");
});

test("ts-kutuphane: kilit dosyası package.json ile aynı bağımlılıkları taşır (iki varyant)", () => {
  for (const ek of ["", MCP]) {
    const urun = uret(ek);
    const pj = json(urun, "package.json");
    const kok = json(urun, "package-lock.json").packages[""];
    assert.equal(kok.name, "ornek-paket");
    assert.deepEqual(kok.dependencies ?? {}, pj.dependencies, `${ek || "kütüphane"}: dependencies`);
    assert.deepEqual(kok.devDependencies, pj.devDependencies, `${ek || "kütüphane"}: devDependencies`);
    assert.deepEqual(kok.bin, pj.bin, `${ek || "kütüphane"}: bin`);
  }
});

test("mcp profili: resmî SDK v2, bin ve ./mcp alt yolu, Inspector komutu sürüm sabit", () => {
  const urun = uret(MCP);
  const pj = json(urun, "package.json");
  assert.ok(pj.dependencies["@modelcontextprotocol/server"], "SDK v2 sunucu paketi yok");
  assert.equal(pj.dependencies["@modelcontextprotocol/sdk"], undefined, "v1 paketi kullanılmaz");
  assert.ok(pj.devDependencies["@modelcontextprotocol/client"], "sözleşme testi istemcisi yok");
  assert.deepEqual(pj.bin, { "ornek-paket-mcp": "dist/mcp/stdio.js" });
  assert.deepEqual(pj.exports["./mcp"], { types: "./dist/mcp/sunucu.d.ts", default: "./dist/mcp/sunucu.js" });
  assert.match(pj.scripts["mcp:inspector"], /@modelcontextprotocol\/inspector@\d+\.\d+\.\d+ node dist\/mcp\/stdio\.js/);
  assert.match(pj.scripts["mcp:araclar"], /--cli .* --method tools\/list/);
  assert.match(oku(urun, "src", "mcp", "stdio.ts"), /^#!\/usr\/bin\/env node\n/);
  assert.match(oku(urun, "src", "mcp", "sunucu.ts"), /SUNUCU_ADI = "ornek-paket"/);
});

test("mcp profili: araç sözleşmesi anlık görüntüsü ve sözleşme testi; her araçta şema ve ipuçları", () => {
  const urun = uret(MCP);
  const sozlesme = json(urun, "docs", "mcp-araclar.json");
  assert.ok(sozlesme.tools.length > 0);
  for (const arac of sozlesme.tools) {
    assert.ok(arac.inputSchema && arac.outputSchema, `${arac.name}: şema eksik`);
    assert.equal(arac.annotations?.readOnlyHint, true, `${arac.name}: readOnlyHint`);
    assert.equal(arac.annotations?.destructiveHint, false, `${arac.name}: destructiveHint`);
  }
  const test_ = oku(urun, "src", "mcp", "sozlesme.test.ts");
  assert.match(test_, /InMemoryTransport\.createLinkedPair/);
  assert.match(test_, /docs\/mcp-araclar\.json/);
  assert.match(oku(urun, "src", "mcp", "http.ts"), /hostHeaderValidationResponse[\s\S]*originValidationResponse/);
  assert.match(oku(urun, "src", "mcp", "http-sunucu.ts"), /"127\.0\.0\.1"/, "HTTP yalnız yerel adrese bağlanır");
});

test("mcp profili: RISKS.md istem enjeksiyonu, araç zehirleme, izin ve HTTP yetki notlarını taşır; mcp'siz üründe yok", () => {
  const r = oku(uret(MCP), "RISKS.md");
  for (const parca of [/İstem enjeksiyonu/, /Araç zehirleme/, /\*\*İzinler:\*\*/, /kimlik doğrulama yok/, /token passthrough/])
    assert.match(r, parca);
  const yalin = uret();
  assert.doesNotMatch(oku(yalin, "RISKS.md"), /İstem enjeksiyonu/);
  for (const d of [["src", "mcp"], ["docs", "mcp-araclar.json"], ["docs", "adr", "0004-mcp-sunucu.md"]])
    assert.ok(!existsSync(join(yalin, ...d)), `mcp'siz üründe ${d.join("/")} var`);
  assert.ok(existsSync(join(uret(MCP), "docs", "adr", "0004-mcp-sunucu.md")));
});

test("ts-kutuphane: üretilen ürün kapı uyumu ve mimari denetimde yeşil; AGENTS.md ile CLAUDE.md aynı", () => {
  for (const ek of ["", MCP]) {
    const urun = uret(ek);
    assert.equal(oku(urun, "AGENTS.md"), oku(urun, "CLAUDE.md"));
    for (const betik of ["check_gates.py", "mimari_denetim.py"]) {
      const r = spawnSync("python3", [join(urun, "scripts", betik), "--repo", urun], { encoding: "utf8", cwd: urun });
      assert.equal(r.status, 0, `${betik} (${ek || "kütüphane"}): ${r.stdout}${r.stderr}`);
    }
  }
});
