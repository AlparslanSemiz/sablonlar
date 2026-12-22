"""Kayit ve bulgu modeli: yalniz eklenen JSONL, maskeleme, kanit sha'si.

Alan adlari kir kaydiyla ayni: kayit `id`/`zaman`; isaret `tur=isaret`, `kosu`, `bulgu`, `durum`;
son isaret gecerlidir (var olan satira dokunulmaz).
"""

import fcntl
import hashlib
import json
import os
import re
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

from iz.maske import maskele_metin

KOK = Path(__file__).resolve().parent.parent
MAX_ARALIK = 200
GIT_SHA = 40
DURUMLAR = ("aday", "dogrulandi", "yanlis", "bayat")
RAPOR_TAVANI = 4000
GOREV_TAVANI = 300
KESIM_PAYI = 2000
EV_YOLU = (
    re.compile(r"(?:/home|/Users)/[^/\s\"'`]+"),
    re.compile(r"[A-Za-z]:\\Users\\[^\\\s\"'`]+"),
)
# Kanit: kok'e gore goreli `dosya:satir` ya da `dosya:10-20` (aralik)
KANIT = re.compile(r"^(?P<dosya>[^:\s]+):(?P<bas>\d+)(?:-(?P<son>\d+))?$")
# Duz metin sirlar: anahtar adi kalir, deger maskelenir; ad onek/sonek tasiyabilir (DB_PASSWORD),
# deger `Bearer <jeton>` olabilir
SIR_ATAMASI = re.compile(
    r"(?i)(?<![\w-])"
    r"([\w-]*(?:password|passwd|secret|token|api[_-]?key|private[_-]?key"
    r"|sifre|şifre|parola)[\w-]*)"
    r"([\"']?\s*[:=]\s*)"
    r"((?:(?:Bearer|Basic)\s+)?"
    r"(?:\"(?:[^\"\\]|\\.)*\"|\"[^\r\n]*|'(?:[^'\\]|\\.)*'|'[^\r\n]*|[^\s,;\"'}]+))"
)
# `sunucu:port/...` parola degildir (olumsuz ileri bakis).
# Adres icindeki parola (`sema://kullanici:parola@sunucu`). Bilinen sinir: parola icinde kodlanmamis
# bosluk ya da cift tirnak varsa (gecersiz adres) kalani maskelenmez.
ADRES_PAROLASI = re.compile(r"(?<=://)([^/\s:@\"]*):(?!\d{1,5}(?:[/\s\"]|$))[^\s\"]+@")
PEM_ANAHTAR = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY[A-Z ]*-----.*?(?:-----END [A-Z ]*PRIVATE KEY[A-Z ]*-----|\Z)",
    re.S,
)
# Authorization basligi: sema ne olursa olsun (Bearer, Basic, Token, Digest...) satir sonuna dek
YETKI_BASLIGI = re.compile(r"(?i)(authorization[\w-]*[\"']?\s*[:=]\s*)[^\r\n]+")
SLACK = re.compile(r"\bxox[abposr]-[A-Za-z0-9-]{10,}")
# Uzun hex anahtar (>= 32); yalniz tam uzunlukta ve uygun onekle ozet sayilip korunur
HEX_ANAHTAR = re.compile(r"(?<![0-9A-Fa-f])[0-9A-Fa-f]{32,}(?![0-9A-Fa-f])")
OZETLER = (("sha256 ", 64), ("sha256:", 64), ("md5 ", 32), ("md5:", 32))
_UYARILAN: set[tuple[str, int, str]] = set()
BULGU_KIMLIK = re.compile(r"[A-Za-z]\w*")


class KayitError(ValueError):
    """Kullanici hatasi (bilinmeyen durum, gecersiz kimlik, ...)."""


def kayit_yolu() -> Path:
    ortam = os.environ.get("AJAN_KAYIT")
    return Path(ortam) if ortam else KOK / ".cache" / "ajan" / "kayit.jsonl"


def simdi() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sir_degeri(e: re.Match[str]) -> str:
    """Anahtar adi ve tirnak kalir; tirnakli deger kapanis tirnagina kadar maskelenir."""
    tirnak = e[3][0] if e[3][0] in "\"'" else ""
    return f"{e[1]}{e[2]}{tirnak}***{tirnak}"


def _hex_degeri(e: re.Match[str]) -> str:
    """Korunanlar: tam 40 haneli git sha'si; onekli tam 64 (sha256) ya da 32 (md5) haneli ozet."""
    onek = e.string[: e.start()].lower()
    uzunluk = len(e[0])
    beklenen = [n for o, n in OZETLER if onek.endswith(o)]
    if (uzunluk in beklenen) if beklenen else (uzunluk == GIT_SHA):
        return e[0]
    return "***"


def maskele(metin: str, tavan: int = RAPOR_TAVANI) -> str:
    """E-posta, jeton/sir, telefon ve yerel ev yolu maskelenir; uzun metin kisaltilir."""
    # Desenler uzun metinde yavas: once kes (pay: sinirdaki sir yine maskelensin)
    kesik = len(metin) > tavan + KESIM_PAYI
    metin = metin[: tavan + KESIM_PAYI]
    ev = str(Path.home())
    if len(ev) > 1:
        metin = re.sub(re.escape(ev) + r"(?![\w.-])", "~", metin)  # `/home/ab` `/home/abc`i bozmaz
    for desen in EV_YOLU:
        metin = desen.sub("~", metin)
    # Sira: once atamalar (adres deseni komsu `password=P@...` degerini yutmasin), sonra adres
    # parolasi (e-posta deseni `...#9@sunucu` kuyrugunu yarim maskelemesin), sonra genel desenler
    metin = YETKI_BASLIGI.sub(r"\1***", PEM_ANAHTAR.sub("***", metin))
    metin = SIR_ATAMASI.sub(_sir_degeri, metin)
    metin = maskele_metin(ADRES_PAROLASI.sub(r"\1:***@", metin))
    metin = HEX_ANAHTAR.sub(_hex_degeri, SLACK.sub("***", metin))
    if kesik:
        metin = metin[:-KESIM_PAYI]  # ham kesimin yanindaki yarim sir ciktiya ulasmasin
    return metin[:tavan] + "…" if kesik or len(metin) > tavan else metin


def satir_sha(kanit: str, kok: Path = KOK) -> str | None:
    """Kanit `dosya:satir` ya da `dosya:bas-son` ise o satir(lar)in sha256'si; yoksa None."""
    eslesme = KANIT.match(kanit or "")
    if eslesme is None:
        return None
    yol = (kok / eslesme["dosya"]).resolve()
    if not yol.is_relative_to(kok.resolve()) or not yol.is_file():
        return None
    try:
        satirlar = yol.read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError):
        return None
    bas = int(eslesme["bas"])
    son = int(eslesme["son"] or bas)
    if not 1 <= bas <= son <= len(satirlar) or son - bas >= MAX_ARALIK:
        return None
    return hashlib.sha256("\n".join(satirlar[bas - 1 : son]).encode("utf-8")).hexdigest()


def bulgu_hazirla(ham: dict[str, object], sira: int, kok: Path = KOK) -> dict[str, object]:
    """Ajan yalniz `aday` yazar: gelen durum ne olursa olsun aday olur; kanit sha'si eklenir."""
    kanit = str(ham.get("kanit", ""))
    if satir_sha(kanit, kok) is None:  # kokte gercek `dosya:satir` degilse metindir: maskelenir
        kanit = maskele(kanit, GOREV_TAVANI)
    bulgu: dict[str, object] = {
        "id": f"b{sira}",
        "ozet": maskele(str(ham.get("ozet", "")), GOREV_TAVANI),
        "kanit": kanit,
        "durum": "aday",
    }
    sha = satir_sha(kanit, kok)
    if sha:
        bulgu["sha"] = sha
    return bulgu


def ekle(kayit: dict[str, object], yol: Path | None = None) -> None:
    hedef = yol or kayit_yolu()
    hedef.parent.mkdir(parents=True, exist_ok=True)
    yarim = hedef.is_file() and hedef.stat().st_size > 0 and not hedef.read_bytes().endswith(b"\n")
    with hedef.open("a", encoding="utf-8") as f:
        f.write(("\n" if yarim else "") + json.dumps(kayit, ensure_ascii=False) + "\n")


@contextmanager
def _kilit(hedef: Path) -> Iterator[None]:
    """Surecler arasi dislama: kimlik uretimi ile ekleme tek kilit altinda."""
    hedef.parent.mkdir(parents=True, exist_ok=True)
    with hedef.with_name(hedef.name + ".kilit").open("a") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def oku(yol: Path | None = None) -> list[dict[str, object]]:
    """Gecerli satirlar; bozuk satir atlanir ve satir numarasiyla stderr'e uyari yazilir."""
    hedef = yol or kayit_yolu()
    if not hedef.is_file():
        return []
    out: list[dict[str, object]] = []
    for no, satir in enumerate(hedef.read_text(encoding="utf-8").split("\n"), start=1):
        if not satir.strip():
            continue
        try:
            nesne = json.loads(satir)
        except json.JSONDecodeError:
            nesne = None
        if isinstance(nesne, dict):
            out.append(nesne)
        elif (anahtar := (str(hedef), no, satir)) not in _UYARILAN:  # ayni uyari bir kez
            _UYARILAN.add(anahtar)
            sys.stderr.write(f"UYARI: {hedef.name}:{no}: bozuk kayit satiri atlandi\n")
    return out


def kayitlar(yol: Path | None = None) -> list[dict[str, object]]:
    return [k for k in oku(yol) if k.get("tur") != "isaret"]


def yeni_kayit(
    alanlar: dict[str, object],
    bulgular: list[dict[str, object]],
    yol: Path | None = None,
    kok: Path = KOK,
) -> dict[str, object]:
    """Maskeleyip kayda ekler; kayit kimligi `a0001` bicimindedir.

    `alanlar`: oturum, ajan_tipi, model, gorev, sure_sn, sonuc, rapor (eksik alan bos kalir).
    """
    hedef = yol or kayit_yolu()
    with _kilit(hedef):
        kayit = _kayit_olustur(alanlar, bulgular, hedef, kok)
        ekle(kayit, hedef)
    return kayit


def _sonraki_kimlik(yol: Path) -> str:
    sayilar = [
        int(str(k["id"])[1:]) for k in kayitlar(yol) if re.fullmatch(r"a\d+", str(k.get("id")))
    ]
    return f"a{max(sayilar, default=0) + 1:04d}"


def _kayit_olustur(
    alanlar: dict[str, object], bulgular: list[dict[str, object]], yol: Path, kok: Path
) -> dict[str, object]:
    return {
        "id": _sonraki_kimlik(yol),
        "zaman": simdi(),
        "oturum": str(alanlar.get("oturum", "")),
        "ajan_tipi": str(alanlar.get("ajan_tipi", "")),
        "model": str(alanlar.get("model", "")),
        "gorev": maskele(str(alanlar.get("gorev", "")), GOREV_TAVANI),
        "sure_sn": round(float(str(alanlar.get("sure_sn", 0))), 1),
        "sonuc": str(alanlar.get("sonuc", "")),
        "rapor": maskele(str(alanlar.get("rapor", ""))),
        "bulgular": [bulgu_hazirla(b, i, kok) for i, b in enumerate(bulgular, start=1)],
    }


def durumlar(yol: Path | None = None) -> dict[str, str]:
    """{`kayit/bulgu`: gecerli durum}: kayittaki ilk durum, sonra isaretler (son kazanir)."""
    sonuc: dict[str, str] = {}
    for k in oku(yol):
        if k.get("tur") == "isaret":
            sonuc[f"{k['kosu']}/{k['bulgu']}"] = str(k["durum"])
            continue
        for b in k.get("bulgular", []):  # type: ignore[attr-defined]
            sonuc[f"{k['id']}/{b['id']}"] = str(b["durum"])
    return sonuc


def isaretle(kimlik: str, durum: str, yol: Path | None = None) -> dict[str, object]:
    """`aXXXX/bN` bulgusunun durumunu isaret olarak EKLER."""
    if durum not in DURUMLAR:
        msg = f"bilinmeyen durum: {durum} (var: {', '.join(DURUMLAR)})"
        raise KayitError(msg)
    kosu, _, bulgu = kimlik.partition("/")
    with _kilit(yol or kayit_yolu()):
        if not BULGU_KIMLIK.fullmatch(bulgu) or kimlik not in durumlar(yol):
            msg = f"bulgu yok: {kimlik} (biçim: aXXXX/bN)"
            raise KayitError(msg)
        kayit: dict[str, object] = {
            "tur": "isaret", "zaman": simdi(), "kosu": kosu, "bulgu": bulgu, "durum": durum,
        }  # fmt: skip
        ekle(kayit, yol)
    return kayit


def bayat_isaretle(yol: Path | None = None, kok: Path = KOK) -> list[str]:
    """Kanit satirinin sha'si degisen aday/dogrulandi bulgular bayat olur; kimlikler doner."""
    gecerli = durumlar(yol)
    bayatlar: list[str] = []
    for k in kayitlar(yol):
        for b in k.get("bulgular", []):  # type: ignore[attr-defined]
            kimlik = f"{k['id']}/{b['id']}"
            if gecerli[kimlik] not in ("aday", "dogrulandi") or not b.get("sha"):
                continue
            if satir_sha(b["kanit"], kok) != b["sha"]:
                isaretle(kimlik, "bayat", yol)
                bayatlar.append(kimlik)
    return bayatlar
