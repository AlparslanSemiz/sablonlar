"""Kapi uyumu (stdlib): esik, statik tip, surum, katman, varlik ve hedef kurallari korunuyor.

- gdlintrc: max-file-lines ve function-arguments-number .kapi-esikler.toml esiklerini asmaz
- project.godot: tip uyarilari hata ve kapatilmamis, surum semver, Godot ana surumu
- export_presets.cfg: Windows file_version/product_version bos (bossa config/version kullanilir),
  Android, iOS, Windows, Linux ve web on ayari var
- oyun.toml gecerli; project.godot ve export_presets.cfg'deki turetilen degerler onunla ayni
- kod yalniz src/{mantik,gorunum,ana,kabuk,his,parcalar} ve tests altinda; override.cfg, gerekcesiz susturma yok
- src/mantik, src/kabuk/mantik ve src/his/mantik: ekran, girdi, platform, dosya, ust katman ve tohumsuz rastgelelik
  yok; her dosyanin sinif adi tests/unit/mantik altindaki bir testte gecer
- src/kabuk ve src/his hicbir oyun sinifini kullanmaz (her oyunda aynen durur)
Dalginligi yakalar; kasitli kandirmayi (Expression, source_code...) denetci yakalar.
- varliklar.toml: her gorsel, ses, yazi tipi ve modelin kaynagi ile lisansi yazili; addons/ altindaki her
  eklentinin kaynagi, sabit commit'i ve lisans dosyasi da. Eklenti kodu bizim olcumlere girmez, yalniz
  ag, dosya yazma ve program calistirma cagrisi icin taranir ("hep" olanlar)
- sablonun dosyasi elle degismemis; bilerek ayrilan oyun.toml [sapma]'da gerekceli (sapma.py)
- magaza/<dil>.toml: yazilmis metin magazanin karakter sinirini asmaz
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

from . import ayar, magaza_metni, sapma
from . import godot as gd

LINT_ESIKLERI = {"max-file-lines": "dosya_satir", "function-arguments-number": "parametre"}
HEDEFLER = {  # on ayarin adi: platformu
    "Android": "Android",
    "Android Magaza": "Android",
    "iOS": "iOS",
    "Windows Desktop": "Windows Desktop",
    "Linux": "Linux",
    "Web": "Web",
}
MANTIK_TABANI = {"RefCounted", "Resource"}  # ve src/mantik'in kendi siniflari
TABAN = re.compile(r"\bextends\s+([^\s:]+)")
SINIF = re.compile(r"^(?:@abstract\s+)?class_name\s+(\w+)", re.MULTILINE)
IC_SINIF = re.compile(r"^\s*class\s+(\w+)", re.MULTILINE)
PLATFORM = re.compile(
    r"\b(Input\w*|DisplayServer|RenderingServer|JavaScriptBridge|Engine|OS|Time)\."
    r"|\bget_(?:viewport|tree|window)\b"
    r"|\b(?:FileAccess|DirAccess|ConfigFile|ResourceLoader|ResourceSaver|ClassDB)\b"
    r"|(?<![.\w])(?:pre)?load\(|\bNode\w*\.new\("
)
METIN_YORUM = re.compile(r"""("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|#.*""")
# Genel uretec: nesnesiz randi() ve dizilerin shuffle()/pick_random()'u tohum almaz.
TOHUMSUZ = re.compile(
    r"(?<![.\w])rand(?:i|f|fn|i_range|f_range)\(|\brandomize\(|\.(?:shuffle|pick_random)\("
    r"|\bRandomNumberGenerator\.new\(\)\.|\bCrypto\b"
)
VARLIK = re.compile(r"\.(?:svg|png|jpe?g|webp|wav|ogg|mp3|ttf|otf|woff2?|glb|gltf)$", re.IGNORECASE)
# src/mantik altindaki ama sablonun olan siniflar: oyun genisletir, ortak kod taniyabilir.
SABLON_SINIFLARI = {"Arama", "EsZar", "Mac"}
EKLENTI_GUT = f"addons/{ayar.GUT}"
COMMIT = re.compile(r"[0-9a-f]{40}")
URETILEN = frozenset((".godot", ".arac", ".venv", "addons", "build"))
KOD_YERI = re.compile(
    r"(?:src/(?:mantik|gorunum|ana|kabuk|his|parcalar)|tests)/.*\.gd|(?:scripts|arac)/ikon\.gd"
)  # C# hicbir yerde
# Her pakette duran eklentide olamaz; acilmasi gereken yerde eklenti kirpilir ya da alinmaz.
EKLENTIDE_YASAK = re.compile(
    r"\b(?:HTTP(?:Request|Client)|StreamPeer\w*|PacketPeer\w*|WebSocketPeer|TCPServer|UDPServer"
    r"|JavaScriptBridge|JavaClassWrapper|DirAccess|ResourceSaver|ConfigFile|GDExtension\w*|EditorPlugin)\b"
    r"|\bFileAccess\.\w*(?:WRITE|open_)|\bOS\.(?:execute|create_|shell_|kill)|\bsource_code\b"
)
SUSTURMA = re.compile(r"@warning_ignore(?!_restore)")
UYARI = re.compile(r"^gdscript/warnings/([\w./]+)=(.*)$", re.MULTILINE)
UYARILAR = {
    **dict.fromkeys(("untyped_declaration", "unsafe_property_access", "unsafe_method_access"), 2),
    **{"unsafe_call_argument": 2, "unsafe_cast": 1},
}


def gdlintrc_denetle(kok: Path, esikler: dict[str, int]) -> list[str]:
    metin = (kok / "gdlintrc").read_text(encoding="utf-8")
    hatalar: list[str] = []
    for anahtar, esik_adi in LINT_ESIKLERI.items():
        m = re.search(rf"^{re.escape(anahtar)}: *(\d+)\s*$", metin, re.MULTILINE)
        if not m:
            hatalar.append(f"gdlintrc: {anahtar} yok")
        elif int(m.group(1)) > esikler[esik_adi]:
            hatalar.append(f"gdlintrc: {anahtar} {m.group(1)} > {esik_adi} {esikler[esik_adi]}")
    return hatalar


def proje_denetle(kok: Path) -> list[str]:
    metin = (kok / "project.godot").read_text(encoding="utf-8")
    uyari = {ad: {"true": 1, "1": 1, "2": 2}.get(d, 0) for ad, d in UYARI.findall(metin)}
    en_az = dict.fromkeys(uyari, 1) | UYARILAR  # yazilmis hicbir uyari kapatilamaz
    hatalar = [
        f"project.godot: statik tip kapisi gevsek: gdscript/warnings/{ad} en az {duzey} olmali"
        for ad, duzey in en_az.items()
        if uyari.get(ad, 0) < duzey
    ]
    try:
        surum = gd.oyun_surumu(kok / "project.godot")
        if not gd.SEMVER_RE.match(surum):
            hatalar.append(f"project.godot: config/version semver degil: {surum}")
    except gd.GodotHatasi as e:
        hatalar.append(str(e))
    ana = gd.ana_surum(gd.GODOT_SURUM)
    if not re.search(
        rf'^config/features=PackedStringArray\("{re.escape(ana)}"', metin, re.MULTILINE
    ):
        hatalar.append(f"project.godot: config/features Godot {ana} degil (godot.py GODOT_SURUM)")
    return hatalar


def export_denetle(kok: Path) -> list[str]:
    metin = (kok / "export_presets.cfg").read_text(encoding="utf-8")
    return [
        f"export_presets.cfg: {m.group(1)} elle yazilmis ({m.group(2)}); kaynak project.godot"
        for m in re.finditer(
            r'^application/((?:file|product)_version)="([^"]+)"', metin, re.MULTILINE
        )
    ]


def hedef_denetle(kok: Path) -> list[str]:
    metin = (kok / "export_presets.cfg").read_text(encoding="utf-8")
    var = {ad: platform for _, ad, platform in ayar.on_ayarlar(metin)}
    return [
        f"export_presets.cfg: {ad} on ayari yok"
        for ad, platform in HEDEFLER.items()
        if var.get(ad) != platform
    ]


def yer_denetle(kok: Path) -> list[str]:
    ezen = (kok / "override.cfg").exists()
    hatalar = ["override.cfg: project.godot ayarlarini ezer; sil"] if ezen else []
    for y in sorted((*kok.rglob("*.gd"), *kok.rglob("*.cs"))):
        yol = y.relative_to(kok)
        if yol.parts[0] in URETILEN:
            continue
        if not KOD_YERI.fullmatch(yol.as_posix()):
            hatalar.append(f"{yol.as_posix()}: kod burada olamaz")
        for no, satir in enumerate(y.read_text(encoding="utf-8").splitlines(), 1):
            kod, _, neden = METIN_YORUM.sub(lambda m: '""' if m[1] else m[0], satir).partition("#")
            if SUSTURMA.search(kod) and not neden.strip():
                hatalar.append(f"{yol.as_posix()}:{no}: gerekcesiz @warning_ignore (ayni satira)")
    return hatalar


def _kodlar(dizin: Path, desen: str = "*.gd") -> dict[str, str]:
    """{dosya: kod}; yorum cikar, metnin ici bosalir (metindeki `#` ve `OS.` yaniltmasin)."""
    return {
        y.name: METIN_YORUM.sub(lambda m: '""' if m[1] else "", y.read_text(encoding="utf-8"))
        for y in sorted(dizin.rglob(desen))
    }


def _siniflar(kodlar: dict[str, str]) -> set[str]:
    return {ad for kod in kodlar.values() for ad in SINIF.findall(kod)}


def mantik_denetle(kok: Path) -> list[str]:
    hatalar = _saf_denetle(kok, "src/mantik", ("gorunum", "ana", "kabuk", "his"))
    if (kok / "src/kabuk").is_dir():
        ust = ("mantik", "gorunum", "ana", "kabuk", "his")
        hatalar += _saf_denetle(kok, "src/kabuk/mantik", ust)
    if (kok / "src/his").is_dir():  # his kabugun ayarina bakar, kabuk hissi bilmez
        hatalar += _saf_denetle(kok, "src/his/mantik", ("mantik", "gorunum", "ana"))
    return hatalar


def ortak_denetle(kok: Path) -> list[str]:
    """Kabuk ve his her oyunda aynidir: oyunun sinif adi ya da yolu geciyorsa kirmizi."""
    oyun = ("mantik", "gorunum", "ana")
    return _tanimaz(kok, "kabuk", (*oyun, "his")) + _tanimaz(kok, "his", oyun)


def _tanimaz(kok: Path, dizin: str, katmanlar: tuple[str, ...]) -> list[str]:
    oyun = set().union(*(_siniflar(_kodlar(kok / "src" / k)) for k in katmanlar))
    oyun -= SABLON_SINIFLARI
    hatalar = []
    for y in sorted((kok / "src" / dizin).rglob("*.gd")):
        metin = y.read_text(encoding="utf-8")
        kod = METIN_YORUM.sub(lambda m: m[1] or "", metin)
        if gecen := oyun & set(re.findall(r"\w+", METIN_YORUM.sub(" ", metin))):
            hatalar.append(f"{y.relative_to(kok).as_posix()}: oyunun sinifi: {sorted(gecen)}")
        if re.search(rf"res://src/(?:{'|'.join(katmanlar)})/", kod):
            hatalar.append(f"{y.relative_to(kok).as_posix()}: oyunun dosyasina bagli")
    return hatalar


def parca_denetle(kok: Path) -> list[str]:
    """Parca paketten cikabilir: adi (class_name) olmaz, yolu yalniz Parcalar'dan acilir."""
    hatalar = []
    for y in sorted((kok / "src").rglob("*.gd")):
        yol = y.relative_to(kok).as_posix()
        kod = METIN_YORUM.sub(lambda m: m[1] or "", y.read_text(encoding="utf-8"))
        if yol.startswith("src/parcalar/"):
            if SINIF.search(kod):
                hatalar.append(f"{yol}: parcada class_name olmaz")
        elif "src/parcalar/" in kod and y.name != "parcalar.gd":
            hatalar.append(f"{yol}: parca yalniz Parcalar.yukle ile acilir")
    return hatalar


def _saf_denetle(kok: Path, dizin: str, ust_katmanlar: tuple[str, ...]) -> list[str]:
    kodlar = _kodlar(kok / dizin)
    hatalar = [] if kodlar else [f"{dizin}: kural dosyasi yok"]
    izinli = MANTIK_TABANI.union(*(SINIF.findall(k) + IC_SINIF.findall(k) for k in kodlar.values()))
    ust = [_siniflar(_kodlar(kok / "src" / katman)) for katman in ust_katmanlar]
    ust_adlar = set().union(*ust) - _siniflar(kodlar)
    proje = (kok / "project.godot").read_text(encoding="utf-8").partition("[autoload]")[2]
    ust_adlar |= set(re.findall(r"^(\w+)=", proje.partition("\n[")[0], re.MULTILINE))
    testler = "\n".join(_kodlar(kok / "tests/unit/mantik", "test_*.gd").values())
    for ad, kod in kodlar.items():
        kelimeler = set(re.findall(r"\w+", kod))
        tabanlar = set(TABAN.findall(kod))
        siniflar = SINIF.findall(kod)
        kosullar = {
            "ekrana, girdiye, dosyaya ya da platforma bagli": PLATFORM.search(kod),
            "yalniz RefCounted, Resource ya da kural sinifi genisletir": tabanlar - izinli,
            "ust katmani (gorunum, ana, kabuk, his, autoload) kullanir": kelimeler & ust_adlar,
            "tohumsuz rastgelelik": TOHUMSUZ.search(kod),
            "class_name yok": not siniflar,
            "sinif adi hicbir kural testinde gecmiyor": not re.search(
                rf"\b(?:{'|'.join(siniflar)})\b", testler
            ),
        }
        hatalar += [f"{dizin}/{ad}: {neden}" for neden, var in kosullar.items() if var]
    return hatalar


def varlik_denetle(kok: Path) -> list[str]:
    veri = tomllib.loads((kok / "varliklar.toml").read_text(encoding="utf-8")).get("varlik", [])
    kayitli = {v["yol"] for v in veri if v.get("kaynak") and v.get("lisans")}
    var = {
        y.relative_to(kok).as_posix()
        for y in kok.rglob("*")
        if VARLIK.search(y.name) and not URETILEN & set(y.relative_to(kok).parts)
    }
    return [f"varliklar.toml: {y} kaynagi ve lisansi yok" for y in sorted(var - kayitli)] + [
        f"varliklar.toml: {v['yol']} dosyasi yok" for v in veri if v["yol"] not in var
    ]


def eklenti_denetle(kok: Path) -> list[str]:
    """Ucuncu taraf kodu: kim yazdi, hangi commit, hangi lisans; her pakettekinde yasak cagri yok."""
    veri = tomllib.loads((kok / "varliklar.toml").read_text(encoding="utf-8")).get("eklenti", [])
    kayitli = {v["yol"]: v for v in veri}
    var = {f"addons/{y.name}" for y in (kok / "addons").glob("*") if y.is_dir()} - {EKLENTI_GUT}
    hatalar = [f"varliklar.toml: {y} eklentisi kayitsiz" for y in sorted(var - set(kayitli))]
    hatalar += [f"varliklar.toml: {y} klasoru yok" for y in sorted(set(kayitli) - var)]
    for yol, kayit in kayitli.items():
        kosullar = {
            "kaynak ya da lisans yazmiyor": not (kayit.get("kaynak") and kayit.get("lisans")),
            "commit 40 haneli degil": not COMMIT.fullmatch(kayit.get("commit", "")),
            "lisans dosyasi yok": not (kok / yol / kayit.get("lisans_dosyasi", "?")).is_file(),
        }
        hatalar += [f"varliklar.toml: {yol}: {neden}" for neden, hata in kosullar.items() if hata]
    return hatalar + _yasak_cagrilar(kok)


def _yasak_cagrilar(kok: Path) -> list[str]:
    try:
        eklentiler = ayar.oku(kok).eklentiler
    except gd.GodotHatasi:
        return []  # ayar.denetle soyluyor
    hep = [ad for ad, parca in eklentiler.items() if parca == ayar.HEP]
    hatalar = []
    for y in sorted(y for ad in hep for y in (kok / "addons" / ad).rglob("*")):
        yol = y.relative_to(kok).as_posix()
        if y.suffix in {".cs", ".dll", ".so", ".gdextension"}:
            hatalar.append(f"{yol}: eklentide yalniz GDScript olur")
        elif y.suffix == ".gd":
            kod = METIN_YORUM.sub(lambda m: '""' if m[1] else "", y.read_text(encoding="utf-8"))
            cagrilar = sorted({m[0] for m in EKLENTIDE_YASAK.finditer(kod)})
            hatalar += [f"{yol}: eklentide yasak cagri {c}" for c in cagrilar]
    return hatalar


def denetle(kok: Path) -> list[str]:
    veri = tomllib.loads((kok / ".kapi-esikler.toml").read_text(encoding="utf-8"))
    hatalar = gdlintrc_denetle(kok, {k: int(v) for k, v in veri.items()}) + ayar.denetle(kok)
    denetimler = (proje_denetle, export_denetle, hedef_denetle, yer_denetle, mantik_denetle)
    ortak = (ortak_denetle, parca_denetle, varlik_denetle, eklenti_denetle)
    for denetim in (*denetimler, *ortak, sapma.denetle, magaza_metni.sinir_hatalari):
        hatalar += denetim(kok)
    return hatalar
