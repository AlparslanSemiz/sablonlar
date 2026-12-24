"""Push oncesi kapi: sinanan agac ile gonderilen commit ayniysa `kontrol`u kosar.

lefthook pre-push cagirir; git stdin satiri: `<yerel ref> <sha> <uzak ref> <sha>`.
Tek kural: yalniz temiz agactaki HEAD gonderilir (uzak dal silme serbest, izlenmeyen dosya engel
degil). Baska dal, eski etiket ya da commit'lenmemis degisiklik kirmizidir.
Cikis: 1 farkli, degilse `kontrol`un kodu.
"""

import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]


def _git(*args: str) -> str:
    bitti = subprocess.run(["git", *args], cwd=KOK, capture_output=True, text=True, check=True)
    return bitti.stdout.strip()


def sorunlar(girdi: str) -> list[str]:
    bulunan = []
    if _git("status", "--porcelain", "--untracked-files=no"):
        bulunan.append("commit'lenmemis degisiklik var: once commit'le ya da geri al")
    head = _git("rev-parse", "HEAD")
    for satir in filter(None, girdi.split("\n")):
        ref, sha, *_ = satir.split(" ")
        silme = not sha.strip("0")
        if not silme and _git("rev-parse", f"{sha}^{{commit}}") != head:
            bulunan.append(f"{ref} HEAD degil, sinanmadi: once ona gec (git switch), sonra gonder")
    return bulunan


def main() -> int:
    bulunan = sorunlar("" if sys.stdin.isatty() else sys.stdin.read())
    for sorun in bulunan:
        sys.stderr.write(f"PUSH KIRMIZI: {sorun}\n")
    if bulunan:
        return 1
    kontrol = [sys.executable, "betikler/gorev.py", "kontrol"]
    return subprocess.run(kontrol, cwd=KOK, check=False).returncode


if __name__ == "__main__":
    sys.exit(main())
