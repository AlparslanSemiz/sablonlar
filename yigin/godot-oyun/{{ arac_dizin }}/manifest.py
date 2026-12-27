"""AndroidManifest.xml'i paketten okur (stdlib): APK'da ikili XML, AAB'de protobuf.

Bicimler: ResourceTypes.h (AOSP frameworks/base) ve Resources.proto (AOSP aapt2).
"""

from __future__ import annotations

import struct
from collections.abc import Iterator

HAVUZ, OGE = 0x0001, 0x0102  # RES_STRING_POOL_TYPE, RES_XML_START_ELEMENT_TYPE
UTF8 = 0x100
METIN_TURU = 0x03
YOK = 0xFFFFFFFF
Oge = tuple[str, dict[str, str]]  # (ad, {oznitelik: deger}); ad alani ongeki olmadan


def ogeler(veri: bytes) -> list[Oge]:
    """Butun ogeler, belge sirasiyla."""
    return list(_ikili(veri) if veri[:4] == b"\x03\x00\x08\x00" else _protobuf(veri))


# --- APK ---


def _ikili(veri: bytes) -> Iterator[Oge]:
    metinler: list[str] = []
    yer = 8
    while yer < len(veri):
        tur, _, boy = struct.unpack_from("<HHI", veri, yer)
        parca = veri[yer : yer + boy]
        if tur == HAVUZ:
            metinler = _havuz(parca)
        elif tur == OGE:
            yield _oge(parca, metinler)
        yer += boy


def _havuz(parca: bytes) -> list[str]:
    kac, _, bayrak, basi = struct.unpack_from("<4I", parca, 8)
    yerler = struct.unpack_from(f"<{kac}I", parca, 28)
    oku = _utf8 if bayrak & UTF8 else _utf16
    return [oku(parca, basi + y) for y in yerler]


def _utf8(parca: bytes, yer: int) -> str:
    for _ in range(2):  # once harf, sonra bayt sayisi
        boy, yer = parca[yer], yer + 1
        if boy & 0x80:
            boy, yer = (boy & 0x7F) << 8 | parca[yer], yer + 1
    return parca[yer : yer + boy].decode("utf-8", "replace")


def _utf16(parca: bytes, yer: int) -> str:
    (boy,) = struct.unpack_from("<H", parca, yer)
    yer += 2
    if boy & 0x8000:
        boy = (boy & 0x7FFF) << 16 | struct.unpack_from("<H", parca, yer)[0]
        yer += 2
    return parca[yer : yer + 2 * boy].decode("utf-16-le", "replace")


def _oge(parca: bytes, metinler: list[str]) -> Oge:
    ad, basi, adim, kac = struct.unpack_from("<IHHH", parca, 20)
    oznitelikler = {}
    for sira in range(kac):
        yer = 16 + basi + sira * adim
        _, oz_ad, ham, _, _, tur, deger = struct.unpack_from("<IIIHBBI", parca, yer)
        metin = ham if ham != YOK else deger if tur == METIN_TURU else YOK
        oznitelikler[metinler[oz_ad]] = str(deger) if metin == YOK else metinler[metin]
    return metinler[ad], oznitelikler


# --- AAB: alan numaralari Resources.proto'dan ---

DUGUM_OGE = 1
OGE_AD, OGE_OZNITELIK, OGE_COCUK = 3, 4, 5
OZ_AD, OZ_DEGER = 2, 3
SAYI, UZUNLUKLU = 0, 2  # protobuf tel turleri
SABIT_BOY = {1: 8, 5: 4}


def _protobuf(veri: bytes) -> Iterator[Oge]:
    for no, oge in _alanlar(veri):
        if no != DUGUM_OGE:
            continue
        ad, oznitelikler, cocuklar = "", {}, []
        for alan, icerik in _alanlar(oge):
            if alan == OGE_AD:
                ad = icerik.decode("utf-8", "replace")
            elif alan == OGE_OZNITELIK:
                oz = dict(_alanlar(icerik))
                deger = oz.get(OZ_DEGER, b"").decode("utf-8", "replace")
                oznitelikler[oz.get(OZ_AD, b"").decode()] = deger
            elif alan == OGE_COCUK:
                cocuklar.append(icerik)
        yield ad, oznitelikler
        for cocuk in cocuklar:
            yield from _protobuf(cocuk)


def _alanlar(veri: bytes) -> Iterator[tuple[int, bytes]]:
    """Yalniz uzunluklu alanlar; sayilar atlanir."""
    yer = 0
    while yer < len(veri):
        anahtar, yer = _sayi(veri, yer)
        no, tur = anahtar >> 3, anahtar & 7
        if tur == SAYI:
            _, yer = _sayi(veri, yer)
        elif tur == UZUNLUKLU:
            boy, yer = _sayi(veri, yer)
            yield no, veri[yer : yer + boy]
            yer += boy
        else:
            yer += SABIT_BOY[tur]


def _sayi(veri: bytes, yer: int) -> tuple[int, int]:
    sonuc = kayma = 0
    while True:
        bayt = veri[yer]
        sonuc, yer, kayma = sonuc | (bayt & 0x7F) << kayma, yer + 1, kayma + 7
        if not bayt & 0x80:
            return sonuc, yer
