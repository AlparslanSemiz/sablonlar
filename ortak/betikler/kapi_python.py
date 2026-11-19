"""Kapi uyumu (Python yigini): ruff, complexipy, import-linter, kapsama ve uzunluk betigi.

check_gates.py bunu cagirir. Her denetim ihlalleri satir listesi olarak dondurur.
"""

import io
import re
import tokenize
import tomllib
from pathlib import Path

from kapi_ts import Esikler, Json, as_dict, as_list, disla_kaynak, strings, test_glob_mu

RUFF_KURALLARI = ("PLR0912", "PLR0913", "PLR0917", "PLR1702")
ONIZLEME_KURALLARI = frozenset({"PLR0917", "PLR1702"})
# (ruff pylint ayari, esikler anahtari)
RUFF_DEGERLERI = (
    ("max-branches", "dal_sayisi"),
    ("max-args", "parametre"),
    ("max-positional-args", "parametre"),
    ("max-nested-blocks", "ic_ice_blok"),
)
ZORUNLU_SOZLESME_TURLERI = ("acyclic_siblings", "protected", "private_modules")
GOLGE_DOSYALAR = ("ruff.toml", ".ruff.toml", ".importlinter")
UZUNLUK_BAYRAKLARI = (
    ("dosya_satir", re.compile(r"--(?:dosya|sinir|max-dosya|dosya-satir)[= ](\d+)")),
    ("fonksiyon_satir", re.compile(r"--(?:fonksiyon|max-fonksiyon|fonksiyon-satir)[= ](\d+)")),
)


def py_yorumlari(metin: str) -> list[str]:
    """Python kaynaginin yalniz yorum tokenlerini verir (dizgiler sayilmaz); bozuksa ValueError."""
    try:
        return [
            t.string
            for t in tokenize.generate_tokens(io.StringIO(metin).readline)
            if t.type == tokenize.COMMENT
        ]
    except (tokenize.TokenError, SyntaxError) as hata:
        raise ValueError(str(hata)) from hata


def toml_oku(yol: Path, bulgu: list[str]) -> Json | None:
    """TOML'u okur; yok ya da bozuksa ihlal ekler ve None doner."""
    if not yol.is_file():
        bulgu.append(f"{yol.name}: yapilandirma dosyasi yok (silinmis)")
        return None
    try:
        return tomllib.loads(yol.read_text(encoding="utf-8"))
    except (tomllib.TOMLDecodeError, OSError, UnicodeDecodeError) as hata:
        bulgu.append(f"{yol.name}: okunamadi ({hata})")
        return None


def ignore_kapsar(kod: str, secimler: list[str]) -> bool:
    """Listedeki bir onek ya da ALL bu kurali kapsiyor mu (ruff secici anlami)."""
    return any(s == "ALL" or (s != "" and kod.startswith(s)) for s in secimler)


def secili_mi(kod: str, secimler: list[str], acik_onizleme: bool) -> bool:
    """Kural secili mi; onizleme kurallari explicit-preview-rules ile yalniz tam kodla secilir."""
    if kod in secimler:
        return True
    if acik_onizleme and kod in ONIZLEME_KURALLARI:
        return False
    return ignore_kapsar(kod, secimler)


def ruff_liste(ruff: Json, anahtarlar: tuple[str, ...]) -> list[str]:
    """[tool.ruff] ve [tool.ruff.lint] altindaki ayni adli listeleri birlestirir."""
    lint = as_dict(ruff.get("lint"))
    return [s for k in anahtarlar for kaynak in (ruff, lint) for s in strings(kaynak.get(k))]


def ruff_dosya_ignore(ruff: Json) -> dict[str, list[str]]:
    """per-file-ignores ve extend-per-file-ignores (iki konumda) tek sozluk."""
    sonuc: dict[str, list[str]] = {}
    for kaynak in (ruff, as_dict(ruff.get("lint"))):
        for anahtar in ("per-file-ignores", "extend-per-file-ignores"):
            for desen, kodlar in as_dict(kaynak.get(anahtar)).items():
                sonuc.setdefault(desen, []).extend(strings(kodlar))
    return sonuc


def ruff_secim(ruff: Json) -> list[str]:
    """PLR0912/13/17/1702 secili, ignore'siz; preview ve explicit-preview-rules acik."""
    bulgu: list[str] = []
    lint = as_dict(ruff.get("lint"))
    onizleme = lint.get("preview", ruff.get("preview"))
    acik = lint.get("explicit-preview-rules", ruff.get("explicit-preview-rules"))
    if onizleme is not True:
        bulgu.append("pyproject [tool.ruff]: preview acik degil (PLR0917/PLR1702 onizleme kurali)")
    if acik is not True:
        bulgu.append("pyproject [tool.ruff]: explicit-preview-rules acik degil")
    secimler = ruff_liste(ruff, ("select", "extend-select"))
    ignore = ruff_liste(ruff, ("ignore", "extend-ignore"))
    for kod in RUFF_KURALLARI:
        if not secili_mi(kod, secimler, acik is True):
            bulgu.append(f"pyproject [tool.ruff]: {kod} secili degil")
        if ignore_kapsar(kod, ignore):
            bulgu.append(f"pyproject [tool.ruff]: {kod} ignore/extend-ignore ile kapatilmis")
    for desen, kodlar in ruff_dosya_ignore(ruff).items():
        for kod in RUFF_KURALLARI:
            if not test_glob_mu(desen) and ignore_kapsar(kod, kodlar):
                bulgu.append(f"pyproject [tool.ruff]: per-file-ignores {desen!r} {kod} kapatiyor")
    return bulgu


def ruff_kapsami(ruff: Json) -> list[str]:
    """exclude/extend-exclude kaynak icermemeli; include varsa src'yi kapsamali."""
    desenler = ruff_liste(ruff, ("exclude", "extend-exclude"))
    bulgu = [f"pyproject [tool.ruff]: exclude kaynak dislar: {d}" for d in disla_kaynak(desenler)]
    dahil = strings(ruff.get("include"))
    if dahil and not any(d.startswith(("src", "**", ".")) for d in dahil):
        bulgu.append(f"pyproject [tool.ruff]: include src'yi kapsamiyor: {dahil}")
    return bulgu


def ruff_degerleri(ruff: Json, e: Esikler) -> list[str]:
    """max-branches, max-args, max-positional-args, max-nested-blocks verilmis ve <= esik olmali."""
    bulgu: list[str] = []
    pylint = {**as_dict(ruff.get("pylint")), **as_dict(as_dict(ruff.get("lint")).get("pylint"))}
    for ayar, anahtar in RUFF_DEGERLERI:
        deger = pylint.get(ayar)
        if not isinstance(deger, int) or isinstance(deger, bool):
            bulgu.append(
                f"pyproject [tool.ruff.lint.pylint]: {ayar} verilmemis (varsayilan esigi asar)"
            )
        elif deger > e[anahtar]:
            bulgu.append(
                f"pyproject [tool.ruff.lint.pylint]: {ayar}={deger} esigi ({e[anahtar]}) asiyor"
            )
    return bulgu


def src_kapsar(yol: str) -> bool:
    """complexipy paths girdisi src'yi kapsiyor mu."""
    norm = yol.removeprefix("./").rstrip("/")
    return norm in {"", ".", "src"} or norm.startswith("src/")


def complexipy_denetle(tool: Json, e: Esikler) -> list[str]:
    """complexipy: max-complexity-allowed <= esik, paths src'yi kapsar, exclude kaynak icermez."""
    ayar = as_dict(tool.get("complexipy"))
    if not ayar:
        return ["pyproject [tool.complexipy]: yapilandirma yok"]
    bulgu: list[str] = []
    sinir = ayar.get("max-complexity-allowed")
    if not isinstance(sinir, int) or isinstance(sinir, bool):
        bulgu.append("pyproject [tool.complexipy]: max-complexity-allowed verilmemis")
    elif sinir > e["bilissel_karmasiklik"]:
        bulgu.append(f"pyproject [tool.complexipy]: max-complexity-allowed={sinir} > esik")
    if not any(src_kapsar(p) for p in strings(ayar.get("paths"))):
        bulgu.append("pyproject [tool.complexipy]: paths src'yi kapsamiyor")
    for desen in disla_kaynak(strings(ayar.get("exclude"))):
        bulgu.append(f"pyproject [tool.complexipy]: exclude kaynak dislar: {desen}")
    return bulgu


def importlinter_denetle(tool: Json) -> list[str]:
    """import-linter: sozlesme var, ignore_imports yok, her sozlesmede guidance, uc tur mevcut."""
    ayar = as_dict(tool.get("importlinter"))
    if not ayar:
        return ["pyproject [tool.importlinter]: yapilandirma yok"]
    sozlesmeler = [as_dict(c) for c in as_list(ayar.get("contracts"))]
    bulgu = [] if sozlesmeler else ["pyproject [tool.importlinter]: sozlesme yok"]
    if "ignore_imports" in ayar:
        bulgu.append("pyproject [tool.importlinter]: ignore_imports kullanilamaz")
    for sozlesme in sozlesmeler:
        ad = sozlesme.get("name")
        if "ignore_imports" in sozlesme:
            bulgu.append(f"pyproject importlinter sozlesmesi {ad!r}: ignore_imports")
        rehber = sozlesme.get("broken_contract_guidance")
        if not isinstance(rehber, str) or not rehber.strip():
            bulgu.append(f"pyproject importlinter sozlesmesi {ad!r}: broken_contract_guidance yok")
    turler = {sozlesme.get("type") for sozlesme in sozlesmeler}
    if sozlesmeler:
        bulgu.extend(
            f"pyproject [tool.importlinter]: {tur} sozlesmesi yok"
            for tur in ZORUNLU_SOZLESME_TURLERI
            if tur not in turler
        )
    return bulgu


def kapsama_denetle(tool: Json, e: Esikler, seviye: str) -> list[str]:
    """Urun seviyesinde cov-fail-under (ve coverage fail_under) >= kapsama olmali."""
    if seviye != "urun":
        return []
    opts = as_dict(as_dict(tool.get("pytest")).get("ini_options")).get("addopts", "")
    metin = " ".join(strings(opts)) or str(opts)
    degerler = [float(d) for d in re.findall(r"--cov-fail-under[= ](\d+(?:\.\d+)?)", metin)]
    rapor = as_dict(as_dict(tool.get("coverage")).get("report")).get("fail_under")
    if isinstance(rapor, int | float) and not isinstance(rapor, bool):
        degerler.append(float(rapor))
    if not degerler or min(degerler) < e["kapsama"]:
        return [
            f"pyproject: urun seviyesinde cov-fail-under {degerler or 'yok'} < esik {e['kapsama']}"
        ]
    return []


def uzunluk_denetle(repo: Path, e: Esikler) -> list[str]:
    """(e) scripts/uzunluk.py var; gorev.py dosya ve fonksiyon siniri verir, sinirlar <= esik."""
    bulgu: list[str] = []
    if not (repo / "scripts" / "uzunluk.py").is_file():
        bulgu.append("scripts/uzunluk.py: uzunluk kapisi yok (silinmis)")
    gorev = repo / "scripts/gorev.py"
    metin = gorev.read_text(encoding="utf-8") if gorev.is_file() else ""
    cagrilar = " ".join(s for s in metin.splitlines() if "uzunluk.py" in s)
    if not cagrilar:
        return [*bulgu, "scripts/gorev.py: uzunluk.py cagrilmiyor"]
    for anahtar, desen in UZUNLUK_BAYRAKLARI:
        degerler = [int(d) for d in desen.findall(cagrilar)]
        if not degerler:
            bulgu.append(f"scripts/gorev.py: uzunluk.py {anahtar} siniri verilmemis")
        elif max(degerler) > e[anahtar]:
            bulgu.append(
                f"scripts/gorev.py: uzunluk.py {anahtar} siniri {max(degerler)} > esik {e[anahtar]}"
            )
    return bulgu


def python_denetle(repo: Path, e: Esikler, seviye: str) -> list[str]:
    """(b) pyproject + uzunluk betigi; ruff.toml gibi pyproject'i gecersiz kilan dosyalar ihlal."""
    bulgu = [
        f"{ad}: pyproject yapilandirmasini gecersiz kilar"
        for ad in GOLGE_DOSYALAR
        if (repo / ad).exists()
    ]
    pyproject = toml_oku(repo / "pyproject.toml", bulgu)
    if pyproject is None:
        return bulgu
    tool = as_dict(pyproject.get("tool"))
    ruff = as_dict(tool.get("ruff"))
    return [
        *bulgu,
        *ruff_secim(ruff),
        *ruff_kapsami(ruff),
        *ruff_degerleri(ruff, e),
        *complexipy_denetle(tool, e),
        *importlinter_denetle(tool),
        *kapsama_denetle(tool, e, seviye),
        *uzunluk_denetle(repo, e),
    ]
