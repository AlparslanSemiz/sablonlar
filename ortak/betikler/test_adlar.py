"""Ad sozlugu (ortak/adlar.toml) ile uretilen cekirdek gorev.py ve atolye gorev.py ayni adlari tasir."""

import importlib.util
import os
import sys
import tomllib
import unittest
from pathlib import Path
from types import ModuleType

import cekirdek_uret

KOK = Path(__file__).resolve().parents[2]
ATOLYE = Path(
    os.environ.get("ATOLYE_GOREV", "/home/alp/dev/maarif-fizik/maarif-fizik/betikler/gorev.py")
)


def sozluk() -> dict:
    return tomllib.loads((KOK / "ortak" / "adlar.toml").read_text(encoding="utf-8"))


def yukle(yol: Path, ad: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(ad, yol)
    assert spec is not None
    assert spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    sys.modules[ad] = modul
    spec.loader.exec_module(modul)
    return modul


def adlar(alan: str) -> set[str]:
    return {ad for ad, kayit in sozluk()["gorev"].items() if kayit[alan]}


class AdSozlukTesti(unittest.TestCase):
    @classmethod
    def tearDownClass(cls) -> None:
        cekirdek_uret.temizle()

    def test_kontrol_adlari_gorev_olarak_tanimli(self) -> None:
        s = sozluk()
        for alan in ("atolye", "cekirdek"):
            with self.subTest(alan=alan):
                self.assertLessEqual(set(s["kontrol"][alan]), adlar(alan))
                self.assertEqual(len(s["kontrol"][alan]), len(set(s["kontrol"][alan])))

    def test_uretilen_cekirdek_gorev_sozlukle_ayni(self) -> None:
        modul = yukle(cekirdek_uret.uret() / "betikler" / "gorev.py", "cekirdek_gorev")
        self.assertEqual(set(modul.hedefler()), adlar("cekirdek"))
        self.assertEqual(modul.KONTROL, sozluk()["kontrol"]["cekirdek"])

    def test_atolye_gorev_sozlukle_ayni(self) -> None:
        if not ATOLYE.is_file():
            self.skipTest(f"atolye gorev.py yok: {ATOLYE} (ATOLYE_GOREV ile ver)")
        modul = yukle(ATOLYE, "atolye_gorev")
        self.assertEqual(set(modul.hedefler()), adlar("atolye"))
        self.assertEqual(modul.KONTROL, sozluk()["kontrol"]["atolye"])

    def test_cekirdek_adlarinin_atolyede_karsiligi_var_ya_aciklamali(self) -> None:
        for ad, kayit in sozluk()["gorev"].items():
            if kayit["cekirdek"] and not kayit["atolye"]:
                with self.subTest(ad=ad):
                    self.assertTrue(kayit.get("aciklama"), f"{ad}: atolyede yok, aciklama gerekli")


if __name__ == "__main__":
    unittest.main()
