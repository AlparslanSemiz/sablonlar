#!/usr/bin/env python3
"""hono-workers Worker kapılarını (tip kayması, OpenAPI anlık görüntüsü, dry-run, paket boyutu) bilerek
kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  hono-workers.worker.py liste <urun>        -> hono-workers ürünlerinde ad|komut|regex satırları, aksi halde boş
  hono-workers.worker.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: wrangler.jsonc'e değişken eklenir ama worker-configuration.d.ts yenilenmez; zod şeması
değişir ama docs/openapi.json yenilenmez; wrangler main'i olmayan dosyaya işaret eder (dry-run);
pakete ~300 kB sıkışmaz veri girer (worker_kb aşımı).
"""

from __future__ import annotations

import base64
import os
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = r"""worker-tip-kaymasi|npm run tipler:kontrol|^worker-configuration\.d\.ts eski \(wrangler\.jsonc değişti\)
openapi-fark|npx vitest run --project kenar src/openapi.test.ts|docs/openapi\.json eski
worker-dry-run-main-yok|npm run boyut|dry-run başarısız
worker-kb-asimi|npm run boyut|boyut kapısı kırıldı: worker paketi
"""


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", newline="") as f:
        return f.read()


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", newline="") as f:
        f.write(metin)


def secili(urun: Path) -> bool:
    cevap = urun / ".copier-answers.yml"
    return cevap.is_file() and "yigin: hono-workers" in oku(cevap).split("\n")


def sed_degistir(yol: Path, eski: str, yeni: str) -> None:
    """`grep -q eski` ardından `sed -i s/eski/yeni/`: her satırda ilk eşleşme değişir; yoksa exit 1."""
    metin = oku(yol)
    if eski not in metin:
        raise SystemExit(1)
    yaz(yol, "".join(s.replace(eski, yeni, 1) for s in metin.splitlines(keepends=True)))


def tip_kaymasi(urun: Path) -> None:
    # wrangler.jsonc'e yeni değişken (tip dosyası yenilenmedi); sed `0,/re/` yalnız ilk eşleşme
    yol = urun / "wrangler.jsonc"
    metin = oku(yol)
    eski = '"LOG_LEVEL": "info",'
    if eski not in metin:
        raise SystemExit(1)
    yaz(yol, metin.replace(eski, eski + '\n    "KIR_DEGISKENI": "x",', 1))


def kb_asimi(urun: Path) -> None:
    # ~330 kB base64 (gzip sonrası ~250 kB): paket worker_kb'yi aşar; yan etkili satır ağaç sallamada elenmez
    veri = base64.b64encode(os.urandom(250000)).decode("ascii")
    yaz(urun / "src/index.ts", f'Reflect.set(globalThis, "kirVeri", "{veri}");\n', "a")


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    "worker-tip-kaymasi": tip_kaymasi,
    # sözleşme değişir: url alanı en az 2 karakter olur (docs/openapi.json'da minLength 1)
    "openapi-fark": lambda u: sed_degistir(
        u / "src/features/links/routes.ts", "url: z.string().min(1)", "url: z.string().min(2)"
    ),
    "worker-dry-run-main-yok": lambda u: sed_degistir(
        u / "wrangler.jsonc", '"main": "src/index.ts"', '"main": "src/yok.ts"'
    ),
    "worker-kb-asimi": kb_asimi,
}


def degisti(urun: Path) -> bool:
    durum = subprocess.run(
        ["git", "-C", str(urun), "status", "--porcelain"], capture_output=True, text=True, check=False
    )
    return bool(durum.stdout.strip())


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) < 3 or not argv[1] or not argv[2]:
            sys.stderr.write("kullanım: uygula <ad> <urun>\n")
            return 1
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen senaryo: {argv[1]}\n")
            return 1
        islev(Path(argv[2]))
        if not degisti(Path(argv[2])):
            sys.stderr.write(f"bozma uygulanmadı: {argv[1]}\n")
            return 1
        return 0
    sys.stderr.write("kullanım: hono-workers.worker.py liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
