import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { argumanlar, ihlalleriBul, satirSayisi, testDosyasiMi } from "./dosya-uzunlugu.mjs";

const BETIK = fileURLToPath(new URL("./dosya-uzunlugu.mjs", import.meta.url));

function geciciProje(dosyalar) {
  const kok = mkdtempSync(join(tmpdir(), "uzunluk-"));
  for (const [yol, satir] of Object.entries(dosyalar)) {
    mkdirSync(join(kok, yol, ".."), { recursive: true });
    writeFileSync(join(kok, yol), "x\n".repeat(satir));
  }
  return kok;
}

function calistir(cwd, ...args) {
  return spawnSync(process.execPath, [BETIK, ...args], { cwd, encoding: "utf8" });
}

test("satirSayisi sondaki satır sonunu saymaz", () => {
  assert.equal(satirSayisi(""), 0);
  assert.equal(satirSayisi("a"), 1);
  assert.equal(satirSayisi("a\nb\n"), 2);
});

test("test dosyaları ayrılır", () => {
  assert.equal(testDosyasiMi("src/a.test.ts"), true);
  assert.equal(testDosyasiMi("src/a.spec.tsx"), true);
  assert.equal(testDosyasiMi("src/a.ts"), false);
});

test("sınırı aşan dosya ihlaldir, sınırdaki değil; test dosyası sayılmaz", () => {
  const kok = geciciProje({ "src/tam.ts": 300, "src/uzun.ts": 301, "src/uzun.test.ts": 900 });
  try {
    const { ihlaller, taranan } = ihlalleriBul({
      kok: join(kok, "src"),
      sinir: 300,
      uzantilar: [".ts"],
    });
    assert.equal(taranan, 2);
    assert.equal(ihlaller.length, 1);
    assert.match(ihlaller[0], /uzun\.ts: 301 satır/);
  } finally {
    rmSync(kok, { recursive: true });
  }
});

test("CLI: ihlalde 1, temizde 0, taranan 0 ise 1", () => {
  const kok = geciciProje({ "src/a.ts": 5, "bos/b.md": 5 });
  try {
    assert.equal(calistir(kok).status, 0);
    assert.equal(calistir(kok, "--sinir", "4").status, 1);
    const bos = calistir(kok, "--kok", "bos");
    assert.equal(bos.status, 1);
    assert.match(bos.stderr, /taranan dosya yok/);
  } finally {
    rmSync(kok, { recursive: true });
  }
});

test("argümanlar geçersiz girdiyi reddeder", () => {
  assert.throws(() => argumanlar(["--sinir", "0"]), /pozitif/);
  assert.throws(() => argumanlar(["--yok", "1"]), /bilinmeyen/);
  assert.throws(() => argumanlar(["--kok"]), /değer yok/);
  assert.deepEqual(argumanlar([]), { kok: "src", sinir: 300, uzantilar: [".ts", ".tsx"] });
});
