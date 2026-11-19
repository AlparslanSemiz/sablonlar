// Sayfa `lastmod` değeri git geçmişinden gelir (dosyanın son değişiklik günü). Kurallar:
//  - CI=true iken sığ klon ya da git yokluğu derlemeyi AÇIK MESAJLA kırar (yanlış tarih yayınlanmaz);
//  - yerelde git yoksa, depo değilse ya da klon sığsa lastmod hiç yazılmaz (uydurma tarih yok).
import { execFileSync } from "node:child_process";

type GitSonuc =
  | { tur: "tamam"; cikti: string }
  | { tur: "git-yok" }
  | { tur: "depo-degil" }
  | { tur: "hata"; mesaj: string };

export type GitCalistirici = (args: string[]) => GitSonuc;

export interface TarihAyari {
  git: GitCalistirici;
  ci: boolean;
}

export class GitTarihHatasi extends Error {}

export interface GercekGitSecenegi {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

/** CI ortamı mı? (GitHub Actions `CI=true` verir.) */
export function ciMi(env: NodeJS.ProcessEnv): boolean {
  return env.CI === "true" || env.CI === "1";
}

function hataSonucu(hata: unknown): GitSonuc {
  const e = hata as { code?: string; stderr?: Buffer | string; message?: string };
  if (e.code === "ENOENT") return { tur: "git-yok" };
  const stderr = String(e.stderr ?? "");
  if (/not a git repository/i.test(stderr)) return { tur: "depo-degil" };
  if (/does not have any commits/i.test(stderr)) return { tur: "tamam", cikti: "" };
  return { tur: "hata", mesaj: stderr.trim() || (e.message ?? "bilinmeyen git hatası") };
}

/** Gerçek git'i çağıran çalıştırıcı (yalnız okuma komutları). */
export function gercekGit(secenek: GercekGitSecenegi = {}): GitCalistirici {
  return (args) => {
    try {
      const cikti = execFileSync("git", args, {
        encoding: "utf8",
        cwd: secenek.cwd,
        env: secenek.env ?? process.env,
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 30_000,
      });
      return { tur: "tamam", cikti };
    } catch (hata) {
      return hataSonucu(hata);
    }
  };
}

const SIG_KLON_MESAJI =
  "git klonu sığ (shallow): lastmod tarihleri yanlış çıkar. CI'da checkout adımına `fetch-depth: 0` ver (actions/checkout).";
const GIT_YOK_MESAJI =
  "git geçmişi okunamadı (git yok ya da klasör bir git deposu değil). CI'da tam klon gerekir: `fetch-depth: 0`.";

/** Tarihçe kullanılabilir mi? false = lastmod yazılmaz (yalnız yerelde); CI'da sorun varsa fırlatır. */
export function tarihceKullanilabilir({ git, ci }: TarihAyari): boolean {
  const sig = git(["rev-parse", "--is-shallow-repository"]);
  if (sig.tur === "hata") throw new GitTarihHatasi(`git hatası: ${sig.mesaj}`);
  if (sig.tur !== "tamam") {
    if (ci) throw new GitTarihHatasi(GIT_YOK_MESAJI);
    return false;
  }
  if (sig.cikti.trim() !== "true") return true;
  if (ci) throw new GitTarihHatasi(SIG_KLON_MESAJI);
  return false;
}

const GUN = /^\d{4}-\d{2}-\d{2}$/;

/** Verilen yollardaki son değişikliğin günü (`YYYY-MM-DD`); commit'lenmemiş dosya için undefined. */
export function sonDegisiklikGunu(git: GitCalistirici, yollar: string[]): string | undefined {
  const sonuc = git(["log", "-1", "--format=%cs", "--", ...yollar]);
  if (sonuc.tur === "hata") throw new GitTarihHatasi(`git hatası: ${sonuc.mesaj}`);
  if (sonuc.tur !== "tamam") return undefined;
  const gun = sonuc.cikti.trim();
  return GUN.test(gun) ? gun : undefined;
}
