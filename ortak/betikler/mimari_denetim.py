# ruff: noqa: RUF001, RUF002, RUF003  # Turkce metin: noktasiz i harfi ruff icin belirsiz karakter
"""Mimari denetim: bir repodaki şablon uyumunu denetler, bulguları satır satır basar.

Kullanım: python3 mimari_denetim.py [--repo <yol>] [--ci-yok]   (bulgu varsa çıkış 1)
`--ci-yok` ya da `CI_YOK=1`: `ci.yml` etiket denetimi atlanır, kalan kurallar koşar.
Ortak kaynaktır; ürünlere copier ile gelir, elle düzenlenmez.
"""

from __future__ import annotations

import argparse
import os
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

# Yer tutucu olmayan kimlik ve gerçek e-posta denetimi (yalnız ad ve maskeli parça basılır).
TARAMA_DISI_DIZINLER = frozenset(
    {".git", "node_modules", ".venv", "dist", "build", "coverage", ".wrangler", ".astro"}
    | {"__pycache__", ".pytest_cache", ".ruff_cache", ".stryker-tmp", "reports", "mutants"}
    | {"target", "playwright-report", "test-results", ".lighthouseci"}
)
TARAMA_DISI_DOSYALAR = frozenset({"package-lock.json", "uv.lock", "Cargo.lock"})
EN_BUYUK_TARAMA = 1_000_000
WRANGLER_ADLARI = frozenset({"wrangler.jsonc", "wrangler.json", "wrangler.toml"})
KIMLIK_JSON = re.compile(r'"(account_id|database_id)"\s*:\s*"([^"]*)"')
KIMLIK_TOML = re.compile(r'^\s*(account_id|database_id)\s*=\s*"([^"]*)"', re.MULTILINE)
KIMLIK_YER_TUTUCU_PARCALARI = ("‹", "<", "TODO", "YOUR", "REPLACE", "XXXX", "$" + "{", "{" + "{")
SIFIR_KIMLIK = re.compile(r"^[0\-]+$")
EPOSTA = re.compile(
    r"(?<![\w.%+-])[A-Za-z0-9][A-Za-z0-9._%+-]*@"
    r"([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b"
)
KURGUSAL_ALAN_SONLARI = frozenset({"invalid", "test", "example", "localhost"})
IZINLI_YEREL_PARCALAR = frozenset({"git", "noreply"})
SITE_YAPILANDIRMASI = "site.config.json"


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


def _yigin(repo: Path) -> str:
    metin = _oku(repo / ".copier-answers.yml") or ""
    eslesme = re.search(r"^yigin:\s*['\"]?([\w-]+)", metin, re.MULTILINE)
    return eslesme.group(1) if eslesme else ""


def site_bulgulari(repo: Path) -> list[str]:
    """astro-site: site.config.json var olmalı; yasal alanlarda yer tutucu kalmamalı."""
    metin = _oku(repo / SITE_YAPILANDIRMASI)
    if metin is None:
        if _yigin(repo) == "astro-site":
            return [f"{SITE_YAPILANDIRMASI} yok"]
        return []
    return [f"{SITE_YAPILANDIRMASI} yer tutucu içeriyor: {t}" for t in YER_TUTUCULAR if t in metin]


def _taranacak_dosyalar(repo: Path) -> list[Path]:
    dosyalar: list[Path] = []
    for kok, dizinler, adlar in os.walk(repo):
        dizinler[:] = sorted(d for d in dizinler if d not in TARAMA_DISI_DIZINLER)
        dosyalar.extend(Path(kok) / a for a in sorted(adlar) if a not in TARAMA_DISI_DOSYALAR)
    return dosyalar


def _kimlik_yer_tutucu_mu(deger: str) -> bool:
    return (
        deger.strip() == ""
        or bool(SIFIR_KIMLIK.match(deger))
        or any(p in deger for p in KIMLIK_YER_TUTUCU_PARCALARI)
    )


def _dosya_kimlikleri(yol: Path) -> list[str]:
    """Bir wrangler dosyasındaki (yorum satırları hariç) yer tutucu olmayan kimlik anahtarları."""
    metin = _oku(yol) or ""
    satirlar = [s for s in metin.splitlines() if not s.lstrip().startswith(("//", "#"))]
    icerik = "\n".join(satirlar)
    eslesmeler = KIMLIK_JSON.findall(icerik) + KIMLIK_TOML.findall(icerik)
    return [anahtar for anahtar, deger in eslesmeler if not _kimlik_yer_tutucu_mu(deger)]


def kimlik_bulgulari(repo: Path) -> list[str]:
    """wrangler yapılandırmasında yer tutucu olmayan account_id/database_id (gerçek kimlik)."""
    bulgular: list[str] = []
    for yol in _taranacak_dosyalar(repo):
        if yol.name not in WRANGLER_ADLARI:
            continue
        ad = yol.relative_to(repo).as_posix()
        bulgular.extend(
            f"{ad}: {anahtar} yer tutucu değil (gerçek kimlik olabilir)"
            for anahtar in _dosya_kimlikleri(yol)
        )
    return bulgular


def _eposta_gercek_mi(yerel: str, alan: str) -> bool:
    etiketler = alan.lower().split(".")
    kurgusal = etiketler[-1] in KURGUSAL_ALAN_SONLARI or "example" in etiketler[:-1]
    noreply = alan.lower().endswith("users.noreply.github.com")
    izinli = noreply or yerel.lower() in IZINLI_YEREL_PARCALAR
    return not (kurgusal or izinli)


def eposta_bulgulari(repo: Path) -> list[str]:
    """Metin dosyalarında gerçek e-posta deseni (example.*, .invalid, .test, noreply hariç)."""
    bulgular: list[str] = []
    for yol in _taranacak_dosyalar(repo):
        try:
            if yol.stat().st_size > EN_BUYUK_TARAMA:
                continue
            metin = yol.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        for eslesme in EPOSTA.finditer(metin):
            yerel, alan = eslesme.group(0).split("@", 1)[0], eslesme.group(1)
            if _eposta_gercek_mi(yerel, alan):
                ad = yol.relative_to(repo).as_posix()
                bulgular.append(f"{ad}: gerçek e-posta deseni ({yerel[:1]}***@{alan})")
    return bulgular


def denetle(repo: Path, ci: bool = True) -> list[str]:
    """Bütün denetimleri koşar, bulguları sırayla döndürür (`ci=False`: ci.yml etiketi atlanır)."""
    bulgular: list[str] = []
    denetimler = (
        mimari_bulgulari,
        adr_bulgulari,
        ajan_bulgulari,
        *((ci_bulgulari,) if ci else ()),
        cevap_bulgulari,
        site_bulgulari,
        kimlik_bulgulari,
        eposta_bulgulari,
    )
    for denetim in denetimler:
        bulgular.extend(denetim(repo))
    return bulgular


def main(argv: list[str] | None = None) -> int:
    ayrac = argparse.ArgumentParser(description="Şablon uyumu (mimari) denetimi")
    ayrac.add_argument("--repo", default=".", help="denetlenecek repo kökü (öntanımlı: .)")
    ayrac.add_argument("--ci-yok", action="store_true", help="ci.yml etiket denetimini atla")
    args = ayrac.parse_args(argv)
    repo = Path(args.repo)
    if not repo.is_dir():
        sys.stdout.write(f"repo dizini yok: {repo}\n")
        return 1
    bulgular = denetle(repo, ci=not (args.ci_yok or os.environ.get("CI_YOK") == "1"))
    for bulgu in bulgular:
        sys.stdout.write(f"{bulgu}\n")
    return 1 if bulgular else 0


if __name__ == "__main__":
    raise SystemExit(main())
