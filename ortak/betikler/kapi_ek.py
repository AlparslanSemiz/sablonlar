"""Kapi uyumu (ek denetimler): cakisma kalintisi ve paket boyutu butcesi.

check_gates.py bunu cagirir; komut satirindan da kosar:
  python3 scripts/kapi_ek.py kalinti [dosya...]   (dosya yoksa butun depo; lefthook: staged)
Cakisma kalintisi: satir basinda tam 7 karakterlik esitlik cizgisi ya da ardindan bosluk/satir
sonu gelen 7 karakterlik kucuktur/buyuktur isaretleri ile *.rej ve *.orig dosyalari. Dislama yalniz
URUN_DIZINLERI'dir (ad bazli dislama yok); Markdown setext alt cizgisi (farkli uzunluk), satir ici
gecis ve jinja dosyalari temiz sayilir. Isaretler bu kaynakta satir basinda yazilmaz.
Boyut butcesi (yalniz ek_denetle icinde): vite-react'ta .size-limit.json dist ve dist-tek'i kapsar,
her limit paket_kb'yi asmaz, kontrol 'boyut' kapisini cagirir; hono-workers ve hono-ssr'da
scripts.boyut worker-boyutu.mjs kullanir ve --sinir worker_kb'yi asmaz. Esik anahtari
.kapi-esikler.toml'da yoksa (eski urun) ve boyut yapilandirmasi da yoksa atlanir; yapilandirma
varken esik yoksa ihlaldir.
Bu betik ortak/ altinda tek kaynaktir; urune copier ile gelir, elle duzenlenmez.
"""

import os
import re
import sys
from collections.abc import Iterable, Iterator
from pathlib import Path

from kapi_ts import URUN_DIZINLERI, Esikler, Json, as_dict, as_list, jsonc_coz

MESAJ = "CAKISMA KALINTISI"
KALINTI_UZANTILARI = (".rej", ".orig")
ISARET = re.compile(r"^(?:<{7}|>{7})(?=\s|$)")
ORTA = re.compile(r"^={7}$")
BOYUT_ESIGI = {"vite-react": "paket_kb", "hono-workers": "worker_kb", "hono-ssr": "worker_kb"}
BIRIM_BAYT = {"b": 1, "kb": 1000, "kib": 1024, "mb": 1_000_000, "mib": 1_048_576}
LIMIT = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*(b|kb|kib|mb|mib)\s*$", re.IGNORECASE)
SINIR = re.compile(r"--sinir[=\s]+(\d+(?:\.\d+)?)(?!\S)")


def kalinti_dosyalari(repo: Path) -> Iterator[Path]:
    """Taranacak dosyalar: URUN_DIZINLERI (.git, node_modules vb.) haric, butun agac."""
    for kok, dizinler, adlar in os.walk(repo):
        dizinler[:] = [d for d in sorted(dizinler) if d not in URUN_DIZINLERI]
        yield from (Path(kok) / ad for ad in sorted(adlar))


def dosya_bulgulari(yol: Path, goster: str) -> list[str]:
    """Bir dosyadaki kalinti bulgulari: .rej/.orig adi ve satir basi isaretleri (ikili atlanir)."""
    bulgu: list[str] = []
    if yol.name.endswith(KALINTI_UZANTILARI):
        bulgu.append(f"{goster}: {yol.suffix} dosyasi (yama/birlestirme artigi)")
    try:
        ham = yol.read_bytes()
    except OSError as hata:
        return [*bulgu, f"{goster}: okunamadi ({hata})"]
    if b"\0" in ham[:8192]:
        return bulgu
    for no, satir in enumerate(ham.decode("utf-8", errors="replace").splitlines(), start=1):
        if ISARET.match(satir) or ORTA.match(satir):
            bulgu.append(f"{goster}:{no}: cakisma isareti {satir[:7]!r}")
    return bulgu


def dislanmis(yol: Path, repo: Path) -> bool:
    """Depo icinde URUN_DIZINLERI'nden birinin altindaki yol taranmaz."""
    try:
        parcalar = yol.resolve().relative_to(repo.resolve()).parts[:-1]
    except ValueError:
        return False
    return any(p in URUN_DIZINLERI for p in parcalar)


def kalinti_denetle(repo: Path, dosyalar: Iterable[Path] | None = None) -> list[str]:
    """Cakisma kalintisi bulgulari (bos = temiz); dosyalar verilmezse butun depo taranir."""
    if dosyalar is None:
        adaylar = kalinti_dosyalari(repo)
    else:
        adaylar = (p for p in dosyalar if p.is_file() and not dislanmis(p, repo))
    bulgu: list[str] = []
    for yol in adaylar:
        try:
            goster = str(yol.relative_to(repo))
        except ValueError:
            goster = str(yol)
        bulgu += dosya_bulgulari(yol, goster)
    return bulgu


def limit_bayt(deger: object) -> float | None:
    """size-limit limiti (sayi = bayt, '120 kB' dizgisi) bayt olarak; anlasilmazsa None."""
    if isinstance(deger, int | float) and not isinstance(deger, bool):
        return float(deger)
    eslesme = LIMIT.match(deger) if isinstance(deger, str) else None
    return float(eslesme[1]) * BIRIM_BAYT[eslesme[2].lower()] if eslesme else None


def yol_kokleri(girdi: Json) -> set[str]:
    """size-limit girdisinin path alaninin ilk dizin adlari ('dist/**/*' -> 'dist')."""
    yol = girdi.get("path")
    yollar = [yol] if isinstance(yol, str) else as_list(yol)
    return {y.removeprefix("./").split("/")[0] for y in yollar if isinstance(y, str)}


def size_limit_denetle(repo: Path, kb: int) -> list[str]:
    """vite-react: .size-limit.json dist ve dist-tek'i kapsar, her limit esigi (kB) asmaz."""
    yol = repo / ".size-limit.json"
    try:
        girdiler = as_list(jsonc_coz(yol.read_text(encoding="utf-8")))
    except (ValueError, OSError) as hata:
        return [f".size-limit.json: yok ya da okunamadi ({hata})"]
    bulgu: list[str] = []
    kokler: set[str] = set()
    for girdi in map(as_dict, girdiler):
        kokler |= yol_kokleri(girdi)
        bayt = limit_bayt(girdi.get("limit"))
        if bayt is None:
            bulgu.append(f".size-limit.json: {girdi.get('name')!r} limiti yok ya da anlasilmiyor")
        elif bayt > kb * 1000:
            ad, deger = girdi.get("name"), girdi["limit"]
            bulgu.append(f".size-limit.json: {ad!r} limiti {deger} > paket_kb {kb} kB")
    bulgu += [f".size-limit.json: {d} kapsanmiyor" for d in ("dist", "dist-tek") if d not in kokler]
    return bulgu


def kontrol_kapilari(kontrol: str) -> list[str]:
    """kontrol'un kostugu kapilar: `node scripts/kontrol.ts a b` ya da `npm run a && ...`."""
    m = re.match(r"\s*node\s+scripts/kontrol\.ts\s+(.*)$", kontrol)
    if m:
        return m[1].split()
    return re.findall(r"\bnpm run ([\w:.-]+)", kontrol)


def boyut_betik_denetle(yigin: str, scripts: Json, kb: int) -> list[str]:
    """package.json: kontrol boyut cagirir; hono: scripts.boyut worker-boyutu.mjs, --sinir <= kb."""
    bulgu: list[str] = []
    boyut = str(scripts.get("boyut", ""))
    if "boyut" not in kontrol_kapilari(str(scripts.get("kontrol", ""))):
        bulgu.append("package.json: scripts.kontrol 'boyut' kapisini cagirmiyor")
    if yigin == "vite-react":
        if "size-limit" not in boyut:
            bulgu.append("package.json: scripts.boyut size-limit kosmuyor")
        return bulgu
    if "worker-boyutu.mjs" not in boyut:
        bulgu.append("package.json: scripts.boyut worker-boyutu.mjs kullanmiyor")
    sinir = SINIR.search(boyut)
    if sinir is None:
        bulgu.append("package.json: scripts.boyut --sinir vermiyor")
    elif float(sinir[1]) > kb:
        bulgu.append(f"package.json: scripts.boyut --sinir {sinir[1]} > worker_kb {kb} kB")
    return bulgu


def boyut_denetle(repo: Path, e: Esikler, yigin: str) -> list[str]:
    """Paket boyutu butcesi (vite-react, hono-workers, hono-ssr); diger yigin ve eski urunde bos."""
    anahtar = BOYUT_ESIGI.get(yigin)
    if anahtar is None:
        return []
    paket = repo / "package.json"
    try:
        scripts = as_dict(as_dict(jsonc_coz(paket.read_text(encoding="utf-8"))).get("scripts"))
    except (ValueError, OSError) as hata:
        scripts = {}
        if anahtar in e:
            return [f"package.json: okunamadi ({hata})"]
    var = "boyut" in scripts or (repo / ".size-limit.json").exists()
    if anahtar not in e:
        return [f".kapi-esikler.toml: {anahtar} yok (boyut kapisi esiksiz)"] if var else []
    bulgu = boyut_betik_denetle(yigin, scripts, e[anahtar])
    return bulgu + (size_limit_denetle(repo, e[anahtar]) if yigin == "vite-react" else [])


def ek_denetle(repo: Path, e: Esikler, yigin: str, seviye: str) -> list[str]:
    """Ek denetimler (check_gates cagirir): cakisma kalintisi ve paket boyutu butcesi."""
    del seviye
    return kalinti_denetle(repo) + boyut_denetle(repo, e, yigin)


def main(argv: list[str] | None = None) -> int:
    """Komut satiri: 'kalinti [dosya...]'; bulguda cikis 1 ve 'CAKISMA KALINTISI'."""
    arg = sys.argv[1:] if argv is None else argv
    if not arg or arg[0] != "kalinti":
        sys.stderr.write("kullanim: kapi_ek.py kalinti [dosya...]\n")
        return 2
    dosyalar = [Path(d) for d in arg[1:]] if len(arg) > 1 else None
    bulgu = kalinti_denetle(Path.cwd(), dosyalar)
    sys.stdout.write("".join(f"{b}\n" for b in bulgu) + (MESAJ + "\n" if bulgu else ""))
    return 1 if bulgu else 0


if __name__ == "__main__":
    sys.exit(main())
