"""Magaza videosu (stdlib + ffmpeg): Godot film kipi, sonra H.264. Sahneyi oyun verir.

Tanitim App Store olculerindedir (Play ayni dosyayi YouTube adresiyle ister):
https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications/
886x1920, 15-30 sn, en cok 30 kare/sn, H.264 High 4.0, 10-12 Mbps, stereo AAC 256 kbps, en cok 500 MB.
Play yalniz ilk 30 saniyeyi kendiliginden oynatir ve parmak gosterilmesini istemez:
https://support.google.com/googleplay/android-developer/answer/9866151 (ikisi de 27.12.2026'da okundu)
"""

from __future__ import annotations

import re
import shutil
import subprocess
from collections.abc import Mapping
from pathlib import Path

from . import ayar as ay
from . import godot as gd
from . import magaza_metni as mm
from .magaza import CIKTI, kirmizi, kos, plan

FPS = 30
SURE_PAYI = 0.5  # sn
HAM = CIKTI / "ham.avi"
ACILIS = 1  # sn
EZEN = Path("override.cfg")
EZEN_METNI = """[display]

window/size/window_width_override.pc={}
window/size/window_height_override.pc={}
window/size/borderless=true

[editor]

movie_writer/video_quality=0.95
"""
TANITIM, SOSYAL = (886, 1920), (1080, 1920)
SURE_SINIRI = {"tanitim": (15, 30), "sosyal": (6, 10)}
FFMPEG = ("uvx", "--from", "imageio-ffmpeg==0.6.0", "python", "-c")
FFMPEG_YERI = "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"
H264 = (
    *("-c:v", "libx264", "-profile:v", "high", "-level", "4.0"),
    *("-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p"),
    *("-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"),
    *("-b:v", "11M", "-maxrate", "12M", "-bufsize", "24M", "-r", str(FPS)),
    *("-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart"),
)


def yol(tur: str, dil: str) -> Path:
    return CIKTI / "video" / f"{tur}-{dil}.mp4"


def ffmpeg_bul() -> str:
    """PATH'teki ffmpeg, yoksa uvx'in sabit surumu (makineye bir kez iner)."""
    if yol := shutil.which("ffmpeg"):
        return yol
    if (uvx := shutil.which(FFMPEG[0])) is None:
        raise gd.GodotHatasi("ffmpeg yok; kur ya da uv ile uvx'i PATH'e koy")
    sonuc = subprocess.run(
        [uvx, *FFMPEG[1:], FFMPEG_YERI], capture_output=True, encoding="utf-8", check=False
    )
    if sonuc.returncode:
        raise gd.GodotHatasi(f"ffmpeg alinamadi: {sonuc.stderr.strip()}")
    return sonuc.stdout.strip().splitlines()[-1]


def uret(godot: str) -> int:
    """Her dilde tanitim (15-30 sn) ve sosyal kesim (6-10 sn): Godot film kipi, sonra ffmpeg."""
    ayarlar, yon, ffmpeg = video_ayari(), ay.oku().yon, ffmpeg_bul()
    sosyal = ayarlar["sosyal"]
    for k in mm.kayitlar():
        if sosyal not in k.anlar:
            return kirmizi(f"{mm.AYAR.as_posix()}: [video] sosyal '{sosyal}' bir an degil")
        tek = mm.Kayit(k.dil, k.metin, {str(sosyal): k.anlar[str(sosyal)]})
        tanitim = TANITIM[::-1] if yon == "yatay" else TANITIM
        for tur, kayit, boyut in (("tanitim", k, tanitim), ("sosyal", tek, SOSYAL)):
            sure = int(str(ayarlar[f"{tur}_sn"]))
            cikti = yol(tur, k.dil)
            olcu = {"en": boyut[0], "boy": boyut[1], "yogunluk": 2.625}
            istek = plan(kayit, saniye=sure, acilis=ACILIS, **olcu)
            if hata := _film(godot, istek, boyut) or _sikistir(ffmpeg, cikti, sure):
                return kirmizi(hata)
            if hatalar := video_hatalari(ffmpeg, cikti, boyut, sure):
                return kirmizi("\n".join(hatalar))
            print(f"magaza: {cikti.as_posix()} ({sure} sn, {boyut[0]}x{boyut[1]})")
    return 0


def _film(godot: str, istek: dict[str, object], boyut: tuple[int, int]) -> str:
    """Film kipi boyunu yalniz proje ayarindan alir (`--resolution` dinlemez): kosu boyunca ezilir."""
    HAM.unlink(missing_ok=True)
    film = ("--write-movie", str(HAM.resolve()), "--fixed-fps", str(FPS), "--disable-vsync")
    EZEN.write_text(EZEN_METNI.format(*boyut), encoding="utf-8", newline="\n")
    try:
        return kos(godot, "video", istek, *film)
    finally:
        EZEN.unlink()  # kalirsa `kapi` da kirmizidir


def _sikistir(ffmpeg: str, cikti: Path, sure: int) -> str:
    """Bastan kesilir: ilk saniye oyunun acilisidir, magaza.gd onu gecirir."""
    cikti.parent.mkdir(parents=True, exist_ok=True)
    kesit = ("-ss", str(ACILIS), "-i", str(HAM), "-t", str(sure))
    komut = [ffmpeg, "-y", *kesit, *H264, str(cikti)]
    sonuc = subprocess.run(
        komut, capture_output=True, encoding="utf-8", errors="replace", check=False
    )
    HAM.unlink(missing_ok=True)
    return sonuc.stderr if sonuc.returncode else ""


def video_ayari(kok: Path = Path()) -> Mapping[str, object]:
    veri = mm.ayar_oku(kok).get("video")
    ayarlar = veri if isinstance(veri, dict) else {}
    for tur, (en_az, en_cok) in SURE_SINIRI.items():
        sure = ayarlar.get(f"{tur}_sn")
        if type(sure) is not int or not en_az <= sure <= en_cok:
            raise gd.GodotHatasi(f"{mm.AYAR.as_posix()}: {tur}_sn {en_az}-{en_cok} tam sayi olmali")
    return ayarlar


def video_hatalari(ffmpeg: str, cikti: Path, boyut: tuple[int, int], sure: int) -> list[str]:
    sonuc = subprocess.run(
        [ffmpeg, "-i", str(cikti)],
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    return kunye_hatalari(sonuc.stderr, boyut, sure)


def kunye_hatalari(kunye: str, boyut: tuple[int, int], sure: int) -> list[str]:
    """ffmpeg'in dosya kunyesinden: sure, boy, kodek, kare hizi ve ses."""
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", kunye)
    gercek = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0
    kosullar = {
        f"sure {gercek} sn, {sure} bekleniyordu": abs(gercek - sure) > SURE_PAYI,
        f"boy {boyut[0]}x{boyut[1]} degil": f" {boyut[0]}x{boyut[1]}" not in kunye,
        "H.264 High degil": "h264 (High)" not in kunye,
        "renk yuv420p (tv) degil": " yuv420p(tv" not in kunye,
        f"{FPS} kare/sn degil": f" {FPS} fps" not in kunye,
        "stereo AAC ses yok": not re.search(r"Audio: aac.*stereo", kunye),
    }
    return [f"video: {neden}" for neden, var in kosullar.items() if var]
