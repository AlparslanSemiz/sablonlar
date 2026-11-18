import assert from "node:assert/strict";
import { test } from "node:test";
import { calis, degerlendir } from "./sinir.mjs";

// Gerçek depcruise 18.8.0 çıktılarının özeti (optionsUsed/ruleSetUsed/environment atıldı).
const TEMIZ = {
  summary: {
    violations: [],
    error: 0,
    warn: 0,
    info: 0,
    ignore: 0,
    advisedExitCode: 0,
    totalCruised: 21,
    totalDependenciesCruised: 38,
  },
};
const SIFIR_MODUL = {
  modules: [],
  summary: {
    violations: [],
    error: 0,
    warn: 0,
    info: 0,
    ignore: 0,
    advisedExitCode: 0,
    totalCruised: 0,
    totalDependenciesCruised: 0,
  },
};
const IHLALLI = {
  summary: {
    violations: [
      {
        type: "dependency",
        from: "src/features/links/core.ts",
        to: "node_modules/hono/dist/types/index.d.ts",
        unresolvedTo: "hono",
        dependencyTypes: ["npm", "import"],
        rule: { severity: "error", name: "cekirdek-hono-import-etmez" },
      },
    ],
    error: 1,
    warn: 0,
    info: 0,
    ignore: 0,
    advisedExitCode: 1,
    totalCruised: 21,
    totalDependenciesCruised: 39,
  },
};

function sahte(sonuc) {
  const kayit = { log: [], error: [] };
  const yaz = { log: (m) => kayit.log.push(m), error: (m) => kayit.error.push(m) };
  return { kayit, yaz, calistir: () => sonuc };
}

test("temiz çıktı geçer", () => {
  const d = degerlendir(TEMIZ);
  assert.equal(d.tamam, true);
  assert.equal(d.taranan, 21);
});

test("0 taranan modül başarısızdır, ihlal olmasa bile", () => {
  const d = degerlendir(SIFIR_MODUL);
  assert.equal(d.tamam, false);
  assert.equal(d.taranan, 0);
  assert.match(d.mesajlar[0], /taranan modül sayısı 0/);
});

test("error düzeyinde ihlal başarısızdır ve kuralı adıyla bildirir", () => {
  const d = degerlendir(IHLALLI);
  assert.equal(d.tamam, false);
  assert.equal(d.ihlal, 1);
  assert.match(d.mesajlar[0], /cekirdek-hono-import-etmez: src\/features\/links\/core\.ts/);
});

test("warn düzeyi kapıyı kırmaz", () => {
  const uyari = {
    summary: {
      ...TEMIZ.summary,
      violations: [{ from: "a", to: "b", rule: { severity: "warn", name: "x" } }],
    },
  };
  assert.equal(degerlendir(uyari).tamam, true);
});

test("beklenmeyen biçim başarısızdır", () => {
  assert.equal(degerlendir({}).tamam, false);
  assert.equal(degerlendir(null).tamam, false);
  assert.equal(degerlendir({ summary: { totalCruised: 3 } }).tamam, false);
});

test("calis: çıkış kodları (0 temiz, 1 ihlal, 1 sıfır modül, 1 JSON yok)", () => {
  const dene = (cikti) => {
    const s = sahte({ status: 0, stdout: JSON.stringify(cikti), stderr: "" });
    return [calis([], { calistir: s.calistir, yaz: s.yaz }), s.kayit];
  };
  assert.equal(dene(TEMIZ)[0], 0);
  assert.equal(dene(IHLALLI)[0], 1);
  const [kod, kayit] = dene(SIFIR_MODUL);
  assert.equal(kod, 1);
  assert.match(kayit.error[0], /taranan modül 0/);
  const bozuk = sahte({ status: 1, stdout: "", stderr: "ERROR: Can't open 'src'" });
  assert.equal(calis([], { calistir: bozuk.calistir, yaz: bozuk.yaz }), 1);
  assert.match(bozuk.kayit.error[0], /JSON üretmedi/);
});

test("calis: argüman verilmezse öntanımlı yol, verilirse o kullanılır", () => {
  const gelen = [];
  const calistir = (args) => {
    gelen.push(args);
    return { status: 0, stdout: JSON.stringify(TEMIZ), stderr: "" };
  };
  const yaz = { log() {}, error() {} };
  calis([], { calistir, yaz });
  calis(["lib"], { calistir, yaz });
  assert.deepEqual(gelen, [["src", "--config", ".dependency-cruiser.cjs"], ["lib"]]);
});
