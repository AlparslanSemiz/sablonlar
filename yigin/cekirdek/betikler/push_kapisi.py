"""Push oncesi on denetim: `kontrol`un sinadigi agac ile gonderilen commit ayni mi?

lefthook pre-push cagirir; git stdin satiri: `<yerel ref> <sha> <uzak ref> <sha>`.
Kirmizi: izlenen dosyada commit'lenmemis degisiklik; HEAD disinda yeni commit gonderimi.
Izlenmeyen dosyalar engel degildir. Cikis: 0 ayni, 1 farkli.
"""

import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent


def _git(*args: str) -> str:
    bitti = subprocess.run(["git", *args], cwd=KOK, capture_output=True, text=True, check=True)
    return bitti.stdout.strip()


def sinanmayan(sha: str) -> bool:
    """`sha` HEAD disinda yeni commit mi tasiyor? (silme ve uzakta zaten olan commit: hayir)"""
    if not sha.strip("0"):  # uzak dal silme
        return False
    if _git("rev-parse", f"{sha}^{{commit}}") == _git("rev-parse", "HEAD"):
        return False
    return bool(_git("rev-list", "-n1", sha, "--not", "--remotes"))


def sorunlar(girdi: str) -> list[str]:
    bulunan = []
    if _git("status", "--porcelain", "--untracked-files=no"):
        bulunan.append("commit'lenmemis degisiklik var: once commit'le ya da geri al")
    for satir in filter(None, girdi.split("\n")):
        ref, sha, *_ = satir.split(" ")
        if sinanmayan(sha):
            bulunan.append(f"{ref} su anki dal degil: once o dala gec (git switch), sonra gonder")
    return bulunan


def main() -> int:
    bulunan = sorunlar("" if sys.stdin.isatty() else sys.stdin.read())
    for sorun in bulunan:
        sys.stderr.write(f"PUSH KIRMIZI: {sorun}\n")
    return 1 if bulunan else 0


if __name__ == "__main__":
    sys.exit(main())
