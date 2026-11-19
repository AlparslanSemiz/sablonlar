# ruff: noqa: RUF001, RUF002, RUF003  # Turkce metin: noktasiz i harfi ruff icin belirsiz karakter
"""Mimari denetim: bir repodaki şablon uyumunu denetler, bulguları satır satır basar.

Kullanım: python3 mimari_denetim.py [--repo <yol>]   (bulgu varsa çıkış 1)
Bu dosya ortak/ altında tek kaynaktır; ürünlere copier ile gelir, elle düzenlenmez.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

# ortak/kurallar.md.jinja ile aynı olmalı (test_mimari_denetim.py eşitliği denetler).
KURALLAR: tuple[str, ...] = (
    "1. Çekirdek (core) dışarıyı bilmez: framework, veritabanı, dosya sistemi, ağ ve tarayıcı yok.",
    "2. Bağımlılık içe doğru akar: adaptörler ve kenarlar çekirdeği import eder, tersi olmaz.",
    "3. Port'u kullanan tanımlar (arayüz) çekirdekte durur; adaptör uygular.",
    "4. G/Ç (SQL, fetch, dosya, depolama) yalnız adaptör dosyalarında.",
    "5. Girdi kenarda şemayla ayrıştırılır; değişmezleri çekirdek korur.",
    "6. Sınırdan düz veri geçer; satır, istek ya da framework nesnesi geçmez.",
    "7. İşlem başına bir kullanım durumu: düz fonksiyon, test birimi odur.",
    "8. Bağlama (kompozisyon) tek yerde yapılır.",
    "9. Özellikler birbirini import etmez; ortak kod `shared/` altına çıkar.",
    "10. İş mantığı DB, HTTP ve arayüz olmadan test edilir; "
    "kenarlar gerçek bağımlılıkla (DB mock'lanmaz).",
    "11. Sınır kuralları CI'da derlemeyi kırar; kural gevşetilmez.",
)

# Jinja bu dosyayı include ile işler: düz çift süslü ayraç yazılamaz, bu yüzden parçalı.
YER_TUTUCULAR: tuple[str, ...] = ("{" + "{", "‹", "TODO")
SECENEK_BASLIGI = "## Değerlendirilen seçenekler"
EN_AZ_SECENEK = 2
CI_ONEK = "AlparslanSemiz/sablonlar/.github/workflows/"
ETIKETLI_CAGRI = re.compile(
    r"^AlparslanSemiz/sablonlar/\.github/workflows/[\w.-]+\.ya?ml@v\d+\.\d+\.\d+$"
)
CAGRI_SATIRI = re.compile(r"^\s*(?:-\s*)?uses:\s*(\S+)")
KURAL_SATIRI = re.compile(r"^(1[01]|[1-9])\. ")


def _oku(yol: Path) -> str | None:
    try:
        return yol.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def mimari_bulgulari(repo: Path) -> list[str]:
    """docs/MIMARI.md var olmalı ve yer tutucu içermemeli."""
    metin = _oku(repo / "docs" / "MIMARI.md")
    if metin is None:
        return ["docs/MIMARI.md yok"]
    return [f"docs/MIMARI.md yer tutucu içeriyor: {t}" for t in YER_TUTUCULAR if t in metin]


def _bolum_madde_sayisi(satirlar: list[str], baslik: str) -> int:
    sayi = 0
    icinde = False
    for satir in satirlar:
        if satir.startswith("## "):
            icinde = satir.strip() == baslik
        elif icinde and satir.startswith(("- ", "* ")):
            sayi += 1
    return sayi


def _adr_bulgulari(yol: Path, ad: str) -> list[str]:
    metin = _oku(yol)
    if metin is None:
        return [f"{ad}: okunamadı"]
    satirlar = metin.splitlines()
    bulgular: list[str] = []
    if not any(s.startswith("# ") for s in satirlar):
        bulgular.append(f"{ad}: başlık ('# ') eksik")
    if not any(s.startswith("Durum:") for s in satirlar):
        bulgular.append(f"{ad}: 'Durum:' eksik")
    for bolum in ("## Bağlam", "## Karar"):
        if bolum not in (s.strip() for s in satirlar):
            bulgular.append(f"{ad}: '{bolum}' eksik")
    bir_y = any(s.startswith("Kapı:") and "1Y" in s for s in satirlar)
    if bir_y and _bolum_madde_sayisi(satirlar, SECENEK_BASLIGI) < EN_AZ_SECENEK:
        bulgular.append(
            f"{ad}: 1Y kararında '{SECENEK_BASLIGI}' altında en az {EN_AZ_SECENEK} seçenek olmalı"
        )
    return bulgular


def adr_bulgulari(repo: Path) -> list[str]:
    """docs/adr/*.md biçimi ve 1Y kararlarda seçenek sayısı."""
    dizin = repo / "docs" / "adr"
    dosyalar = sorted(dizin.glob("*.md")) if dizin.is_dir() else []
    if not dosyalar:
        return ["docs/adr/*.md yok"]
    bulgular: list[str] = []
    for yol in dosyalar:
        bulgular.extend(_adr_bulgulari(yol, f"docs/adr/{yol.name}"))
    return bulgular


def _kural_bulgulari(agents: str) -> list[str]:
    bulgular: list[str] = []
    satirlar = [s.rstrip() for s in agents.splitlines() if KURAL_SATIRI.match(s)]
    for sira, beklenen in enumerate(KURALLAR, start=1):
        bulunan = [s for s in satirlar if s.startswith(f"{sira}. ")]
        if not bulunan:
            bulgular.append(f"AGENTS.md: kural {sira} eksik")
        elif bulunan != [beklenen]:
            bulgular.append(f"AGENTS.md: kural {sira} ortak metinden sapmış")
    return bulgular


def ajan_bulgulari(repo: Path) -> list[str]:
    """CLAUDE.md AGENTS.md ile aynı (ya da yalnız '@AGENTS.md'); 11 kural ortak metinle aynı."""
    agents = _oku(repo / "AGENTS.md")
    claude = _oku(repo / "CLAUDE.md")
    bulgular: list[str] = []
    if agents is None:
        bulgular.append("AGENTS.md yok")
    if claude is None:
        bulgular.append("CLAUDE.md yok")
    elif agents is not None and claude != agents and claude.strip() != "@AGENTS.md":
        bulgular.append("CLAUDE.md AGENTS.md'den farklı")
    if agents is not None:
        bulgular.extend(_kural_bulgulari(agents))
    return bulgular


def _cagri_hedefi(satir: str) -> str | None:
    eslesme = CAGRI_SATIRI.match(satir.split("#", 1)[0])
    if eslesme is None:
        return None
    hedef = eslesme.group(1).strip("'\"")
    return hedef if hedef.startswith("AlparslanSemiz/sablonlar") else None


def ci_bulgulari(repo: Path) -> list[str]:
    """ci.yml ortak iş akışlarını vX.Y.Z etiketiyle çağırmalı (@main ve etiketsiz çağrı yok)."""
    metin = _oku(repo / ".github" / "workflows" / "ci.yml")
    if metin is None:
        return [".github/workflows/ci.yml yok"]
    hedefler = [h for h in map(_cagri_hedefi, metin.splitlines()) if h is not None]
    bulgular = [
        f"ci.yml: etiketsiz ya da değişebilir çağrı: {h}"
        for h in hedefler
        if not ETIKETLI_CAGRI.match(h)
    ]
    if not any(h.startswith(CI_ONEK) for h in hedefler):
        bulgular.append(f"ci.yml: {CI_ONEK}*.yml@vX.Y.Z çağrısı yok")
    return bulgular


def cevap_bulgulari(repo: Path) -> list[str]:
    """.copier-answers.yml var olmalı."""
    if (repo / ".copier-answers.yml").is_file():
        return []
    return [".copier-answers.yml yok"]


def denetle(repo: Path) -> list[str]:
    """Bütün denetimleri koşar, bulguları sırayla döndürür."""
    bulgular: list[str] = []
    for denetim in (mimari_bulgulari, adr_bulgulari, ajan_bulgulari, ci_bulgulari, cevap_bulgulari):
        bulgular.extend(denetim(repo))
    return bulgular


def main(argv: list[str] | None = None) -> int:
    ayrac = argparse.ArgumentParser(description="Şablon uyumu (mimari) denetimi")
    ayrac.add_argument("--repo", default=".", help="denetlenecek repo kökü (öntanımlı: .)")
    repo = Path(ayrac.parse_args(argv).repo)
    if not repo.is_dir():
        sys.stdout.write(f"repo dizini yok: {repo}\n")
        return 1
    bulgular = denetle(repo)
    for bulgu in bulgular:
        sys.stdout.write(f"{bulgu}\n")
    return 1 if bulgular else 0


if __name__ == "__main__":
    raise SystemExit(main())
