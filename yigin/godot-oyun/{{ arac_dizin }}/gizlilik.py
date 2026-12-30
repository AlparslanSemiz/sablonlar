"""Gizlilik politikasi ve magazalarin veri sorulari: oyun.toml'daki acik parcalardan (stdlib).

Hukuki beyandir. Sahip okur, `ozet`i magaza/magaza.toml [onay]'a yazar; metin ya da cevap degisirse
ozet tutmaz ve onay duser. Kaynaklar 27.12.2026'da okundu:
- https://support.google.com/googleplay/android-developer/answer/10787469: yalniz cihazda islenen veri
  "toplanan" sayilmaz; magazanin odeme hizmetinin topladigi odeme bilgisi beyan edilmez
- https://developers.google.com/admob/android/privacy/play-data-disclosure: reklam SDK'sinin topladiklari
- https://developer.apple.com/app-store/app-privacy-details/
"""

from __future__ import annotations

import hashlib
import html
import re
import tomllib
from collections.abc import Mapping
from pathlib import Path

from . import ayar as ay
from . import magaza_metni as mm
from .godot import GodotHatasi

CUMLELER = Path(__file__).with_name("gizlilik.toml")
SAYFA = Path("build/magaza/gizlilik.html")
CEVAPLAR = Path("build/magaza/veri-guvenligi.md")
BOS = "‹{}›"  # doldurulmamis alan metinde boyle gorunur
ALANLAR = {"yayinci": "yayinci", "eposta": "eposta", "tarih": "yururluk"}
BICIMLER = {
    "eposta": re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+"),
    "yururluk": re.compile(r"20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])"),
    "gizlilik_adresi": re.compile(r"https://\S+\.\S+"),
    "destek_adresi": re.compile(r"https://\S+\.\S+"),
}
# Bolum basligi: girecegi parca ("" hep girer)
SECMELI = ("reklam", "satin_alma", "paylasma", "degerlendirme")
STIL = "body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 system-ui,sans-serif}"


def _cumleler() -> dict[str, dict[str, str]]:
    return tomllib.loads(CUMLELER.read_text(encoding="utf-8"))


def bolumler(a: ay.Ayar) -> list[tuple[str, tuple[str, ...]]]:
    """(baslik anahtari, cumle anahtarlari): yalniz acik parcalarinki."""
    durum = "reklam" if "reklam" in a.acik else "kapali"
    izinler = [f"izin_{p}" for p in ("titresim", "reklam", "satin_alma") if p in a.acik]
    return [
        ("", (f"giris_{durum}",)),
        ("b_cihaz", ("cihaz",)),
        *((f"b_{p}", (p,)) for p in SECMELI if p in a.acik),
        ("b_sorun", ("sorun_paylas" if "paylasma" in a.acik else "sorun_pano", "sorun")),
        ("b_izin", tuple(izinler) or ("izin_yok",)),
        ("b_silme", (f"silme_{durum}",)),
        ("b_cocuk", (f"cocuk_{durum}",)),
        ("b_iletisim", ("iletisim",)),
    ]


def _degerler(a: ay.Ayar, genel: Mapping[str, object]) -> dict[str, str]:
    reklam = genel.get("reklam")
    ag = reklam if isinstance(reklam, dict) else {}
    ham = {ad: genel.get(alan) for ad, alan in ALANLAR.items()}
    ham |= {"ag": ag.get("ag"), "ag_adresi": ag.get("gizlilik_adresi")}
    return {"ad": a.ad} | {ad: str(v) if v else BOS.format(ad) for ad, v in ham.items()}


def sayfa(a: ay.Ayar, genel: Mapping[str, object]) -> str:
    """Oyunun butun dilleri tek sayfada; cumlesi olmayan dil hatadir."""
    cumleler, degerler = _cumleler(), _degerler(a, genel)
    if yok := set(a.diller) - set(cumleler):
        raise GodotHatasi(f"gizlilik metni su dillerde yok: {sorted(yok)} (gizlilik.toml)")
    govde = "\n".join(_bolum(dil, cumleler[dil], a, degerler) for dil in a.diller)
    baslik = html.escape(cumleler[a.diller[0]]["baslik"].format(**degerler))
    ust = f'<!doctype html>\n<html lang="{a.diller[0]}">\n<head>\n<meta charset="utf-8">\n'
    ust += '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    return f"{ust}<title>{baslik}</title>\n<style>{STIL}</style>\n</head>\n<body>\n{govde}\n</body>\n</html>\n"


def _bolum(dil: str, cumle: Mapping[str, str], a: ay.Ayar, degerler: Mapping[str, str]) -> str:
    def yaz(anahtar: str) -> str:
        return html.escape(cumle[anahtar].format(**degerler))

    satirlar = [f'<section lang="{dil}">', f"<h1>{yaz('baslik')}</h1>", f"<p>{yaz('tarih')}</p>"]
    for baslik, anahtarlar in bolumler(a):
        satirlar += [f"<h2>{yaz(baslik)}</h2>"] if baslik else []
        satirlar.append(f"<p>{' '.join(map(yaz, anahtarlar))}</p>")
    return "\n".join([*satirlar, "</section>"])


def cevaplar(a: ay.Ayar) -> str:
    """Play Console ve App Store Connect formlarina verilecek cevaplar."""
    reklam, satis = "reklam" in a.acik, "satin_alma" in a.acik
    evet = {True: "Evet", False: "Hayır"}
    satirlar = [
        f"# {a.ad}: mağaza formlarının cevapları",
        "",
        f"`oyun.toml`daki açık parçalardan üretildi: {', '.join(a.acik) or 'yok'}.",
        "",
        "## Google Play",
        f"- Uygulama reklam içeriyor mu: {evet[reklam]}",
        f"- Reklam kimliği (AD_ID) kullanıyor mu: {evet[reklam]}",
        f"- Veri güvenliği, veri topluyor ya da paylaşıyor mu: {evet[reklam]}",
        *(REKLAM_VERISI if reklam else ()),
        f"- Uygulama içi satın alma: {evet[satis]}",
        *(SATIS_NOTU if satis else ()),
        "- Uygulama erişimi: bütün özellikler girişsiz açık",
        "- İçerik derecelendirme: oyuncular birbiriyle konuşmaz, konum paylaşılmaz; dijital satın alma: "
        f"{evet[satis]}. Şiddet, korku, kumar ve dil sorularını oyunu bilen sahip cevaplar",
        "- Hedef yaş: sahip seçer; 13 yaş altı seçilirse Aile politikası da uygulanır",
        "",
        "## App Store",
        f"- App Privacy: {APPLE_REKLAM if reklam else 'Data Not Collected'}",
        "",
    ]
    return "\n".join(satirlar)


REKLAM_VERISI = (
    "  - Yaklaşık konum (IP adresinden): toplanır ve paylaşılır",
    "  - Uygulama etkileşimleri: toplanır ve paylaşılır",
    "  - Çökme kayıtları ve tanılama: toplanır ve paylaşılır",
    "  - Cihaz ve diğer kimlikler: toplanır ve paylaşılır",
    "  - Amaç: reklam, analiz, sahteciliği önleme. Aktarırken şifreli: Evet",
    "  - Bu liste Google Mobile Ads SDK içindir; başka reklam ağında onun kendi sayfasından yazılır",
)
SATIS_NOTU = (
    "  - Ödeme bilgisi: mağazanın ödeme hizmeti toplar, beyan edilmez",
    "  - Satın alma geçmişi: yalnız cihazda durur, toplanmış sayılmaz",
)
APPLE_REKLAM = (
    "Coarse Location, Device ID, Product Interaction, Advertising Data, Crash Data, Performance Data;"
    " Third-Party Advertising. Reklam ağının Apple sayfasıyla karşılaştır; izleme (tracking) varsa izin"
    " penceresi gerekir"
)


def ozet(a: ay.Ayar, genel: Mapping[str, object]) -> str:
    """Sahibin onayladigi metnin parmak izi."""
    return hashlib.sha256((sayfa(a, genel) + cevaplar(a)).encode()).hexdigest()[:12]


def yaz() -> str:
    a, genel = ay.oku(), mm.ayar_oku()
    SAYFA.parent.mkdir(parents=True, exist_ok=True)
    SAYFA.write_text(sayfa(a, genel), encoding="utf-8", newline="\n")
    CEVAPLAR.write_text(cevaplar(a), encoding="utf-8", newline="\n")
    return ozet(a, genel)


def eksikler(kok: Path = Path()) -> list[str]:
    a, genel, yer = ay.oku(kok), mm.ayar_oku(kok), mm.AYAR.as_posix()
    hatalar = [f"{yer}: {ad} bos" for ad in ("yayinci", *BICIMLER) if not genel.get(ad)]
    hatalar += [
        f"{yer}: {ad} gecersiz: {genel[ad]}"
        for ad, bicim in BICIMLER.items()
        if genel.get(ad) and not bicim.fullmatch(str(genel[ad]))
    ]
    if "reklam" in a.acik:
        degerler = _degerler(a, genel)
        hatalar += [
            f"{yer}: [reklam] {alan} bos"
            for ad, alan in (("ag", "ag"), ("ag_adresi", "gizlilik_adresi"))
            if degerler[ad] == BOS.format(ad)
        ]
    onay = genel.get("onay")
    if not isinstance(onay, dict) or onay.get("ozet") != ozet(a, genel):
        hatalar.append(
            f"{yer}: gizlilik metni ve veri cevaplari onaysiz; sahip {SAYFA.as_posix()} ile"
            f" {CEVAPLAR.as_posix()} dosyalarini okuyup [onay] ozet'e {ozet(a, genel)} yazar"
        )
    return hatalar
