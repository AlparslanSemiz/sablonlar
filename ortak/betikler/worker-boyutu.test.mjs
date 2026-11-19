import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { argumanlar, calis, degerlendir, gzipBayt, kbOlarak, paketDosyasi } from "./worker-boyutu.mjs";

const BETIK = fileURLToPath(new URL("./worker-boyutu.mjs", import.meta.url));
const GECICI = [];
after(() => {
  for (const d of GECICI) rmSync(d, { recursive: true, force: true });
});
const gecici = () => {
  const d = mkdtempSync(join(tmpdir(), "worker-boyutu-"));
  GECICI.push(d);
  return d;
};
/** Sıkıştırılamayan (rastgele benzeri, deterministik) içerik: gzip boyutu ~ ham boyut. */
function sikismayanIcerik(bayt) {
  const tampon = Buffer.alloc(bayt);
  let x = 123456789;
  for (let i = 0; i < bayt; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    tampon[i] = x >>> 24;
  }
  return tampon;
}
const sessiz = () => {
  const kayit = { log: [], error: [] };
  return { kayit, yaz: { log: (m) => kayit.log.push(m), error: (m) => kayit.error.push(m) } };
};

test("kbOlarak: 1000 bayt = 1 kB, bir ondalık", () => {
  assert.equal(kbOlarak(0), 0);
  assert.equal(kbOlarak(1000), 1);
  assert.equal(kbOlarak(165_330), 165.3);
});

test("gzipBayt: tekrarlı içerik küçülür", () => {
  assert.ok(gzipBayt(Buffer.from("a".repeat(10_000))) < 100);
});

test("degerlendir: sınırdaki geçer, bir bayt fazlası kırılır", () => {
  assert.equal(degerlendir(200_000, 200).tamam, true);
  assert.equal(degerlendir(200_001, 200).tamam, false);
});

test("argumanlar: --sinir zorunlu pozitif tamsayı, bilinmeyen argüman reddedilir", () => {
  assert.deepEqual(argumanlar(["--sinir", "200"]), {
    sinir: 200,
    env: "production",
    dizin: ".wrangler/kuru",
    dosya: undefined,
  });
  assert.throws(() => argumanlar([]), /--sinir/);
  assert.throws(() => argumanlar(["--sinir", "0"]), /--sinir/);
  assert.throws(() => argumanlar(["--sinir", "x"]), /--sinir/);
  assert.throws(() => argumanlar(["--sinir", "5", "--yok", "1"]), /bilinmeyen argüman/);
  assert.throws(() => argumanlar(["--sinir"]), /için değer yok/);
});

test("paketDosyasi: .js seçilir, .map ve README değil; yoksa açık hata", () => {
  const d = gecici();
  assert.throws(() => paketDosyasi(join(d, "yok")), /çıktı dizini yok/);
  mkdirSync(join(d, "kuru"));
  writeFileSync(join(d, "kuru", "index.js.map"), "{}");
  writeFileSync(join(d, "kuru", "README.md"), "x");
  assert.throws(() => paketDosyasi(join(d, "kuru")), /paket \(\.js\) yok/);
  writeFileSync(join(d, "kuru", "index.js"), "x");
  assert.equal(paketDosyasi(join(d, "kuru")), join(d, "kuru", "index.js"));
});

test("calis: bütçe içinde yeşil, aşımda kırmızı (sınır kB gerçekten karşılaştırılır)", () => {
  const d = gecici();
  const dosya = join(d, "index.js");
  writeFileSync(dosya, sikismayanIcerik(50_000));
  const a = sessiz();
  assert.equal(calis(["--sinir", "60", "--dosya", dosya], a), 0);
  assert.match(a.kayit.log[0], /boyut: tamam \(worker 5\d(\.\d)? kB gzip <= 60 kB\)/);
  const b = sessiz();
  assert.equal(calis(["--sinir", "40", "--dosya", dosya], b), 1);
  assert.match(b.kayit.error[0], /boyut kapısı kırıldı: worker paketi 5\d(\.\d)? kB gzip > 40 kB/);
});

test("calis: wrangler çıktısı üretilmezse ya da dry-run düşerse kapı kırmızı (2)", () => {
  const d = gecici();
  const a = sessiz();
  const kod = calis(["--sinir", "10", "--dizin", join(d, "yok")], { ...a, calistir: () => undefined });
  assert.equal(kod, 2);
  assert.match(a.kayit.error[0], /çıktı dizini yok/);
  const b = sessiz();
  const dustu = calis(["--sinir", "10"], {
    ...b,
    calistir: () => {
      throw new Error("wrangler deploy --dry-run başarısız (1)");
    },
  });
  assert.equal(dustu, 2);
  assert.match(b.kayit.error[0], /dry-run başarısız/);
});

test("komut satırı: --dosya ile çıkış kodu ve mesaj", () => {
  const d = gecici();
  const dosya = join(d, "index.js");
  writeFileSync(dosya, sikismayanIcerik(30_000));
  const ok = spawnSync(process.execPath, [BETIK, "--sinir", "35", "--dosya", dosya], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  const kirik = spawnSync(process.execPath, [BETIK, "--sinir", "20", "--dosya", dosya], { encoding: "utf8" });
  assert.equal(kirik.status, 1);
  assert.match(kirik.stderr, /boyut kapısı kırıldı/);
});
