import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  ciMi,
  type GitCalistirici,
  GitTarihHatasi,
  gercekGit,
  sonDegisiklikGunu,
  tarihceKullanilabilir,
} from "./git-tarih";

const sahte =
  (sonuc: ReturnType<GitCalistirici>): GitCalistirici =>
  () =>
    sonuc;

describe("ciMi", () => {
  it("yalnız CI=true ve CI=1 CI sayılır", () => {
    expect(ciMi({ CI: "true" })).toBe(true);
    expect(ciMi({ CI: "1" })).toBe(true);
    expect(ciMi({ CI: "false" })).toBe(false);
    expect(ciMi({})).toBe(false);
  });
});

describe("tarihceKullanilabilir (sahte git)", () => {
  it("tam klonda true", () => {
    const git = sahte({ tur: "tamam", cikti: "false\n" });
    expect(tarihceKullanilabilir({ git, ci: true })).toBe(true);
  });

  it("sığ klon + CI=true derlemeyi fetch-depth: 0 mesajıyla kırar", () => {
    const git = sahte({ tur: "tamam", cikti: "true\n" });
    expect(() => tarihceKullanilabilir({ git, ci: true })).toThrow(GitTarihHatasi);
    expect(() => tarihceKullanilabilir({ git, ci: true })).toThrow(/sığ.*fetch-depth: 0/);
  });

  it("sığ klon yerelde lastmod'u kapatır (hata yok)", () => {
    const git = sahte({ tur: "tamam", cikti: "true\n" });
    expect(tarihceKullanilabilir({ git, ci: false })).toBe(false);
  });

  it("git yok: yerelde false, CI'da açık hata", () => {
    const git = sahte({ tur: "git-yok" });
    expect(tarihceKullanilabilir({ git, ci: false })).toBe(false);
    expect(() => tarihceKullanilabilir({ git, ci: true })).toThrow(/fetch-depth: 0/);
  });

  it("depo değil: yerelde false, CI'da hata", () => {
    const git = sahte({ tur: "depo-degil" });
    expect(tarihceKullanilabilir({ git, ci: false })).toBe(false);
    expect(() => tarihceKullanilabilir({ git, ci: true })).toThrow(GitTarihHatasi);
  });

  it("beklenmeyen git hatası her zaman fırlatılır", () => {
    const git = sahte({ tur: "hata", mesaj: "bozuk" });
    expect(() => tarihceKullanilabilir({ git, ci: false })).toThrow(/bozuk/);
  });
});

describe("sonDegisiklikGunu (sahte git)", () => {
  it("git çıktısındaki günü döndürür ve yolları -- sonrasına koyar", () => {
    let alinan: string[] = [];
    const git: GitCalistirici = (args) => {
      alinan = args;
      return { tur: "tamam", cikti: "2026-03-04\n" };
    };
    expect(sonDegisiklikGunu(git, ["a.astro", "src/i18n"])).toBe("2026-03-04");
    expect(alinan).toEqual(["log", "-1", "--format=%cs", "--", "a.astro", "src/i18n"]);
  });

  it("commit'lenmemiş dosya, git yokluğu ve bozuk çıktı için undefined", () => {
    expect(sonDegisiklikGunu(sahte({ tur: "tamam", cikti: "" }), ["x"])).toBeUndefined();
    expect(sonDegisiklikGunu(sahte({ tur: "git-yok" }), ["x"])).toBeUndefined();
    expect(sonDegisiklikGunu(sahte({ tur: "tamam", cikti: "dün" }), ["x"])).toBeUndefined();
  });

  it("git hatası fırlatılır", () => {
    expect(() => sonDegisiklikGunu(sahte({ tur: "hata", mesaj: "x" }), ["y"])).toThrow(
      GitTarihHatasi,
    );
  });
});

// Gerçek git ile: geçici depo, sabit commit tarihi, sığ klon ve git'siz ortam.
describe("gercekGit (geçici depo)", () => {
  const temp = mkdtempSync(join(tmpdir(), "git-tarih-"));
  afterAll(() => rmSync(temp, { recursive: true, force: true }));
  const ortam = (tarih: string) => ({
    ...process.env,
    GIT_AUTHOR_NAME: "t",
    GIT_AUTHOR_EMAIL: "t@example.invalid",
    GIT_COMMITTER_NAME: "t",
    GIT_COMMITTER_EMAIL: "t@example.invalid",
    GIT_COMMITTER_DATE: tarih,
    GIT_AUTHOR_DATE: tarih,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
  });
  const git = (cwd: string, tarih: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env: ortam(tarih), stdio: "ignore" });
  const depo = join(temp, "depo");
  const klon = join(temp, "klon");

  it("depo hazırlanır: tam klon true, son değişiklik günü doğru", () => {
    mkdirSync(depo);
    git(depo, "2026-01-02T12:00:00Z", "init", "-q", "-b", "main");
    writeFileSync(join(depo, "a.txt"), "1");
    git(depo, "2026-01-02T12:00:00Z", "add", "a.txt");
    git(depo, "2026-01-02T12:00:00Z", "commit", "-q", "-m", "bir", "--no-gpg-sign");
    writeFileSync(join(depo, "b.txt"), "2");
    git(depo, "2026-02-03T12:00:00Z", "add", "b.txt");
    git(depo, "2026-02-03T12:00:00Z", "commit", "-q", "-m", "iki", "--no-gpg-sign");
    const g = gercekGit({ cwd: depo, env: ortam("2026-02-03T12:00:00Z") });
    expect(tarihceKullanilabilir({ git: g, ci: true })).toBe(true);
    expect(sonDegisiklikGunu(g, ["a.txt"])).toBe("2026-01-02");
    expect(sonDegisiklikGunu(g, ["b.txt"])).toBe("2026-02-03");
    expect(sonDegisiklikGunu(g, ["yok.txt"])).toBeUndefined();
  });

  it("--depth 1 klon CI'da kırılır, yerelde lastmod kapanır", () => {
    execFileSync("git", ["clone", "-q", "--depth", "1", `file://${depo}`, klon], {
      env: ortam("2026-02-03T12:00:00Z"),
      stdio: "ignore",
    });
    const g = gercekGit({ cwd: klon, env: ortam("2026-02-03T12:00:00Z") });
    expect(() => tarihceKullanilabilir({ git: g, ci: true })).toThrow(/fetch-depth: 0/);
    expect(tarihceKullanilabilir({ git: g, ci: false })).toBe(false);
  });

  it("git bulunamazsa (PATH boş) yerelde lastmod yazılmaz, CI'da kırılır", () => {
    const g = gercekGit({ cwd: depo, env: { PATH: "" } });
    expect(tarihceKullanilabilir({ git: g, ci: false })).toBe(false);
    expect(() => tarihceKullanilabilir({ git: g, ci: true })).toThrow(GitTarihHatasi);
  });

  it("git deposu olmayan klasör depo-degil sayılır", () => {
    const bos = join(temp, "bos");
    mkdirSync(bos);
    const g = gercekGit({
      cwd: bos,
      env: { ...ortam("2026-02-03T12:00:00Z"), GIT_CEILING_DIRECTORIES: temp },
    });
    expect(tarihceKullanilabilir({ git: g, ci: false })).toBe(false);
  });
});
