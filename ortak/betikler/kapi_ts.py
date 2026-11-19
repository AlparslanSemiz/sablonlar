"""Kapi uyumu (TS yigini): biome, stryker, uzunluk betigi ve ortak glob yardimcilari.

check_gates.py bunu cagirir. Esik degerleri urundeki .kapi-esikler.toml'dan gelir.
Her denetim ihlalleri satir listesi olarak dondurur; bos liste = uyumlu.
"""

import json
import re
from pathlib import Path
from typing import Any, cast

Esikler = dict[str, int]
Json = dict[str, Any]

# Test globlari tek yerde: yalniz bunlar kural gevsetme/dislama icin muaftir.
# src/ altindaki 'tests' adli bir yol muaf degildir (yalniz kokteki tests/ ve e2e/).
TEST_GLOBS = ["**/*.test.ts", "**/*.test.tsx", "e2e/**", "tests/**"]
TEST_KOKLERI = frozenset({"tests", "test", "e2e"})
TEST_DOSYASI = re.compile(r"^\*?[\w.-]*\.(test|spec)\.(\*|[jt]sx?|py)$|^test_[\w*]+\.py$")
URUN_DIZINLERI = frozenset(
    {"node_modules", ".venv", ".git", "dist", "dist-tek", "coverage", "reports", "mutants"}
    | {".stryker-tmp", "__pycache__", ".pytest_cache", ".ruff_cache", ".mypy_cache", "build"}
)
# Sablondan birebir kopyalanan dizinler (kaynak ve testleri sablonlar ortak/ altinda).
SABLON_KOPYALARI = frozenset({"iz"})
EVRENSEL = frozenset({"**", "**/*", "./**"})
ZAYIF_DUZEYLER = frozenset({"off", "warn", "info"})
MAX_DERINLIK = 5

# (grup, kural, secenek adi, esikler anahtari): Biome 2.6.8'de dogrulanan adlar.
BIOME_KURALLARI = (
    ("complexity", "useMaxParams", "max", "parametre"),
    ("complexity", "noExcessiveLinesPerFunction", "maxLines", "fonksiyon_satir"),
    (
        "complexity",
        "noExcessiveCognitiveComplexity",
        "maxAllowedComplexity",
        "bilissel_karmasiklik",
    ),
    ("style", "noExcessiveLinesPerFile", "maxLines", "dosya_satir"),
    ("nursery", "noExcessiveNestedBlocks", "max", "ic_ice_blok"),
)

_JSONC_TOKEN = re.compile(r'"(?:\\.|[^"\\])*"|//[^\n]*|/\*.*?\*/|[^"/]+|/', re.DOTALL)
_SONDAKI_VIRGUL = re.compile(r'("(?:\\.|[^"\\])*")|,(\s*[}\]])')


def as_dict(value: object) -> Json:
    """Sozluk degilse bos sozluk verir."""
    return cast("Json", value) if isinstance(value, dict) else {}


def as_list(value: object) -> list[Any]:
    """Liste degilse bos liste verir."""
    return cast("list[Any]", value) if isinstance(value, list) else []


def strings(value: object) -> list[str]:
    """Listedeki dizgileri verir."""
    return [x for x in as_list(value) if isinstance(x, str)]


def test_glob_mu(desen: str) -> bool:
    """Desen yalniz test dosyalarini/dizinlerini mi gosteriyor (kok tests/, e2e/, *.test.*)."""
    yol = desen.lstrip("!").removeprefix("./")
    if yol in TEST_GLOBS:
        return True
    parcalar = yol.split("/")
    return bool(TEST_DOSYASI.match(parcalar[-1])) or parcalar[0] in TEST_KOKLERI


def uretim_yolu_mu(desen: str) -> bool:
    """Uretilen/bagimlilik dizini, sablon kopyasi (kok iz/) ya da belge mi (kaynak degil)."""
    yol = desen.lstrip("!").removeprefix("./")
    parcalar = yol.split("/")
    return (
        bool(URUN_DIZINLERI.intersection(parcalar))
        or (parcalar[0] in SABLON_KOPYALARI and parcalar[1:] in ([], ["**"]))
        or parcalar[-1]
        in {
            "package-lock.json",
            "uv.lock",
        }
        or parcalar[-1].endswith(".md")
    )


def disla_kaynak(desenler: list[str]) -> list[str]:
    """Dislama desenlerinden test/uretim disinda kalanlari (kaynak dislayanlari) verir."""
    return [d for d in desenler if not (test_glob_mu(d) or uretim_yolu_mu(d))]


def jsonc_coz(metin: str) -> object:
    """Yorumlu ve sondaki virgullu JSON'u (biome.json) cozer."""
    govde = "".join(
        t
        for t in (m.group(0) for m in _JSONC_TOKEN.finditer(metin))
        if not t.startswith(("//", "/*"))
    )
    return json.loads(_SONDAKI_VIRGUL.sub(lambda m: m.group(1) or m.group(2), govde))


def json_oku(yol: Path, ad: str, bulgu: list[str]) -> Json | None:
    """Yapilandirmayi okur; yok ya da bozuksa ihlal ekler ve None doner."""
    if not yol.is_file():
        bulgu.append(f"{ad}: yapilandirma dosyasi yok (silinmis)")
        return None
    try:
        veri = jsonc_coz(yol.read_text(encoding="utf-8"))
    except (ValueError, OSError) as hata:
        bulgu.append(f"{ad}: okunamadi ({hata})")
        return None
    if not isinstance(veri, dict):
        bulgu.append(f"{ad}: kok nesne degil")
        return None
    return cast("Json", veri)


def birlestir(taban: Json, ust: Json) -> Json:
    """Biome extends birlestirmesi: sozlukler derin, overrides eklenir, digerleri ustte."""
    sonuc = dict(taban)
    for anahtar, deger in ust.items():
        eski = as_dict(taban.get(anahtar))
        if anahtar == "overrides":
            sonuc[anahtar] = as_list(taban.get(anahtar)) + as_list(deger)
        elif eski and isinstance(deger, dict):
            sonuc[anahtar] = birlestir(eski, cast("Json", deger))
        elif isinstance(deger, str) and "level" in eski:
            sonuc[anahtar] = {**eski, "level": deger}
        else:
            sonuc[anahtar] = deger
    return sonuc


def zincir_yukle(yol: Path, ad: str, bulgu: list[str], derinlik: int = 0) -> Json:
    """Biome yapilandirmasini extends zinciriyle birlikte tek sozluge cevirir."""
    ham = json_oku(yol, ad, bulgu)
    if ham is None:
        return {}
    sonuc: Json = {}
    for hedef in strings(ham.get("extends")):
        if not hedef.startswith(".") or derinlik >= MAX_DERINLIK:
            bulgu.append(f"{ad}: extends cozumlenemedi: {hedef}")
            continue
        alt = zincir_yukle(yol.parent / hedef, hedef.removeprefix("./"), bulgu, derinlik + 1)
        sonuc = birlestir(sonuc, alt)
    return birlestir(sonuc, ham)


def kural_duzey(deger: object) -> str | None:
    """Kural degerinden (dizgi ya da {level, options}) duzeyi verir."""
    if isinstance(deger, str):
        return deger
    duzey = as_dict(deger).get("level")
    return duzey if isinstance(duzey, str) else None


def kural_sorunu(deger: object, secenek: str, sinir: int) -> str | None:
    """Kural error degilse ya da secenek esigi asiyorsa/yoksa nedenini verir."""
    if deger is None:
        return "silinmis"
    duzey = kural_duzey(deger)
    if duzey != "error":
        return f"error duzeyinde degil ({duzey})"
    sayi = as_dict(as_dict(deger).get("options")).get(secenek)
    if not isinstance(sayi, int) or isinstance(sayi, bool):
        return f"{secenek} verilmemis"
    return f"{secenek}={sayi} esigi ({sinir}) asiyor" if sayi > sinir else None


def biome_kurallari(efektif: Json, e: Esikler) -> list[str]:
    """Bes kuralin error duzeyinde ve esikten siki olmasini denetler; linter acik olmali."""
    bulgu: list[str] = []
    linter = as_dict(efektif.get("linter"))
    if linter.get("enabled") is False:
        bulgu.append("biome.json: linter kapatilmis")
    kurallar = as_dict(linter.get("rules"))
    for grup, ad, secenek, anahtar in BIOME_KURALLARI:
        sorun = kural_sorunu(as_dict(kurallar.get(grup)).get(ad), secenek, e[anahtar])
        if sorun:
            bulgu.append(f"biome.json: {grup}/{ad} {sorun}")
    return bulgu


def biome_kapsami(efektif: Json) -> list[str]:
    """files/linter includes: kaynak dislayan '!' deseni ya da daraltilmis kapsam ihlaldir."""
    bulgu: list[str] = []
    for bolum in ("files", "linter"):
        desenler = strings(as_dict(efektif.get(bolum)).get("includes"))
        if not desenler:
            continue
        dislanan = [d.lstrip("!") for d in desenler if d.startswith("!")]
        bulgu += [
            f"biome.json: {bolum}.includes kaynak dislar: {d}" for d in disla_kaynak(dislanan)
        ]
        if not EVRENSEL.intersection(desenler):
            bulgu.append(f"biome.json: {bolum}.includes kapsami daraltilmis: {desenler}")
    return bulgu


def override_kurallari(ad: str, kurallar: Json, e: Esikler) -> list[str]:
    """Test disi override'in kural kapatma/dusurmesini ve bes kuralin zayiflamasini bulur."""
    bulgu: list[str] = []
    for grup, govde in kurallar.items():
        for kural, deger in as_dict(govde).items():
            if deger is False or kural_duzey(deger) in ZAYIF_DUZEYLER:
                bulgu.append(f"{ad}: {grup}/{kural} kapatiliyor ya da dusuruluyor")
    for grup, kural, secenek, anahtar in BIOME_KURALLARI:
        deger = as_dict(kurallar.get(grup)).get(kural)
        sorun = None if deger is None else kural_sorunu(deger, secenek, e[anahtar])
        if sorun:
            bulgu.append(f"{ad}: {grup}/{kural} {sorun}")
    return bulgu


def test_override_mu(desenler: list[str]) -> bool:
    """Override yalniz test globlarina mi uygulaniyor (olumsuz desenler sayilmaz)."""
    olumlu = [d for d in desenler if not d.startswith("!")]
    return bool(olumlu) and all(test_glob_mu(d) for d in olumlu)


def biome_overrides(efektif: Json, e: Esikler) -> list[str]:
    """Test globu disina uygulanan, linter/kural gevsetip kapatan override'lari bulur."""
    bulgu: list[str] = []
    for sira, ham in enumerate(as_list(efektif.get("overrides"))):
        ov = as_dict(ham)
        if test_override_mu(strings(ov.get("includes"))):
            continue
        ad = f"biome.json: overrides[{sira}] (test disi)"
        linter = as_dict(ov.get("linter"))
        if linter.get("enabled") is False:
            bulgu.append(f"{ad}: linter kapatiliyor")
        bulgu += override_kurallari(ad, as_dict(linter.get("rules")), e)
    return bulgu


def biome_denetle(repo: Path, e: Esikler) -> list[str]:
    """(a) biome.json + extends zinciri."""
    bulgu: list[str] = []
    yol = repo / "biome.json"
    if not yol.is_file() and (repo / "biome.jsonc").is_file():
        yol = repo / "biome.jsonc"
    efektif = zincir_yukle(yol, yol.name, bulgu)
    if bulgu:
        return bulgu
    return biome_kurallari(efektif, e) + biome_kapsami(efektif) + biome_overrides(efektif, e)


def stryker_denetle(repo: Path, e: Esikler, seviye: str) -> list[str]:
    """(c) stryker: thresholds.break >= mutasyon, mutate bos degil (urun seviyesinde dosya sart)."""
    yol = repo / "stryker.config.json"
    if not yol.is_file():
        return (
            ["stryker.config.json: yapilandirma dosyasi yok (silinmis)"] if seviye == "urun" else []
        )
    bulgu: list[str] = []
    ayar = json_oku(yol, yol.name, bulgu)
    if ayar is None:
        return bulgu
    kesme = as_dict(ayar.get("thresholds")).get("break")
    if not isinstance(kesme, int) or isinstance(kesme, bool) or kesme < e["mutasyon"]:
        bulgu.append(f"stryker.config.json: thresholds.break {kesme!r} < esik {e['mutasyon']}")
    if not [m for m in strings(ayar.get("mutate")) if not m.startswith("!")]:
        bulgu.append("stryker.config.json: mutate bos")
    return bulgu


def uzunluk_denetle(repo: Path, e: Esikler) -> list[str]:
    """(e) package.json 'uzunluk' betigi varsa --sinir verilmeli ve <= dosya_satir."""
    bulgu: list[str] = []
    paket = json_oku(repo / "package.json", "package.json", bulgu)
    komut = as_dict(as_dict(paket).get("scripts")).get("uzunluk")
    if not isinstance(komut, str):
        return bulgu
    sinir = re.search(r"--sinir[= ](\d+)", komut)
    if sinir is None:
        bulgu.append("package.json: uzunluk betigine --sinir verilmemis")
    elif int(sinir.group(1)) > e["dosya_satir"]:
        bulgu.append(f"package.json: uzunluk --sinir {sinir.group(1)} > esik {e['dosya_satir']}")
    return bulgu


def ts_denetle(repo: Path, e: Esikler, seviye: str) -> list[str]:
    """TS yiginlari: biome, stryker ve uzunluk betigi."""
    return biome_denetle(repo, e) + stryker_denetle(repo, e, seviye) + uzunluk_denetle(repo, e)
