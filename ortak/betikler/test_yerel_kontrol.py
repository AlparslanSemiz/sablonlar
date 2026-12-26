"""yerel_kontrol testleri: sahte kosucuyla (ag ve arac gerekmez)."""

import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import arac
import yerel_kontrol as yk


def sonuc(kod: int = 0, cikti: str = "", hata: str = "") -> "subprocess.CompletedProcess[str]":
    return subprocess.CompletedProcess([], kod, cikti, hata)


class Temel(unittest.TestCase):
    def setUp(self) -> None:
        self._gecici = tempfile.TemporaryDirectory()
        self.addCleanup(self._gecici.cleanup)
        self.kok = Path(self._gecici.name)
        self.mesajlar: list[str] = []
        self.komutlar: list[list[str]] = []

    def yaz(self, metin: str) -> None:
        self.mesajlar.append(metin)


class IsAkisiTesti(Temel):
    def akis(self) -> None:
        (self.kok / ".github/workflows").mkdir(parents=True)
        (self.kok / ".github/workflows/ci.yml").write_text("name: x\n", encoding="utf-8")

    def kosucu(self, *sonuclar: "subprocess.CompletedProcess[str]"):
        kuyruk = list(sonuclar)

        def kos(argv: list[str]) -> "subprocess.CompletedProcess[str]":
            self.komutlar.append(argv)
            return kuyruk.pop(0)

        return kos

    def test_is_akisi_yoksa_acik_atlama(self) -> None:
        self.assertEqual(yk.is_akisi(self.kok, self.kosucu(), self.yaz), 0)
        self.assertEqual(self.komutlar, [])
        self.assertTrue(self.mesajlar[0].startswith("ATLANDI: is-akisi"))

    def test_actionlint_ve_zizmor_offline_kosar(self) -> None:
        self.akis()
        self.assertEqual(yk.is_akisi(self.kok, self.kosucu(sonuc(), sonuc()), self.yaz), 0)
        self.assertEqual([k[2] for k in self.komutlar], ["actionlint", "zizmor"])
        self.assertEqual(self.komutlar[1][3:], ["--offline", "--no-progress", ".github/workflows"])
        self.assertEqual(self.mesajlar, [])

    def test_bulgu_cikis_kodu_doner_ve_ikinci_arac_yine_kosar(self) -> None:
        self.akis()
        kod = yk.is_akisi(self.kok, self.kosucu(sonuc(1, hata="bulgu"), sonuc(14)), self.yaz)
        self.assertEqual(kod, 1)
        self.assertEqual(len(self.komutlar), 2)

    def test_linux_disinda_acik_atlama(self) -> None:
        self.akis()
        with mock.patch.object(yk.sys, "platform", "win32"):
            self.assertEqual(yk.is_akisi(self.kok, self.kosucu(), self.yaz), 0)
        self.assertEqual(self.komutlar, [])
        self.assertIn("ATLANDI: is-akisi", self.mesajlar[0])

    def test_ag_yoksa_acik_atlama_kirmizi_degil(self) -> None:
        self.akis()
        hata = "arac.py: actionlint 1.7.12 indirilemedi: https://x"
        self.assertEqual(yk.is_akisi(self.kok, self.kosucu(sonuc(1, hata=hata), sonuc()), self.yaz), 0)
        self.assertIn("ATLANDI: actionlint", self.mesajlar[0])

    def test_sha256_uyusmazligi_atlanmaz(self) -> None:
        self.akis()
        hata = "arac.py: zizmor 1.32.0: sha256 uyusmuyor (beklenen a, bulunan b)"
        self.assertEqual(yk.is_akisi(self.kok, self.kosucu(sonuc(), sonuc(1, hata=hata)), self.yaz), 1)
        self.assertEqual(self.mesajlar, [])


class AraclarTesti(Temel):
    def sabit(self) -> str:
        return arac.ARACLAR["gitleaks"].surum

    def kos_gitleaks(self, cikti: str):
        def kos(argv: list[str]) -> "subprocess.CompletedProcess[str]":
            self.komutlar.append(argv)
            return sonuc(0, cikti)

        return kos

    def test_ayni_surum_yesil(self) -> None:
        with mock.patch("shutil.which", return_value="/x/gitleaks"):
            kod = yk.gitleaks_denetle(self.kos_gitleaks(f"{self.sabit()}\n"), self.yaz)
        self.assertEqual((kod, self.komutlar), (0, [["gitleaks", "version"]]))
        self.assertIn("sabit surumle ayni", self.mesajlar[0])

    def test_farkli_surum_kirmizi(self) -> None:
        with mock.patch("shutil.which", return_value="/x/gitleaks"):
            kod = yk.gitleaks_denetle(self.kos_gitleaks("gitleaks version 8.1.0\n"), self.yaz)
        self.assertEqual(kod, 1)
        self.assertIn("8.1.0", self.mesajlar[0])
        self.assertIn(self.sabit(), self.mesajlar[0])

    def test_kurulu_degilse_uyari(self) -> None:
        with mock.patch("shutil.which", return_value=None):
            kod = yk.gitleaks_denetle(self.kos_gitleaks(""), self.yaz)
        self.assertEqual(kod, 0)
        self.assertTrue(self.mesajlar[0].startswith("UYARI: gitleaks kurulu degil"))
        self.assertEqual(self.komutlar, [])

    def depo(self) -> None:
        subprocess.run(["git", "-C", str(self.kok), "init", "-q"], check=True)

    def test_lefthook_kurulu_degilse_uyari_kirmizi_degil(self) -> None:
        self.depo()
        self.assertEqual(yk.lefthook_denetle(self.kok, yk.kos, self.yaz), 0)
        self.assertTrue(self.mesajlar[0].startswith("UYARI: lefthook kurulu degil"))

    def test_lefthook_kancasi_varsa_sessiz_yesil(self) -> None:
        self.depo()
        kanca = self.kok / ".git/hooks/pre-commit"
        kanca.write_text("#!/bin/sh\ncall_lefthook run pre-commit\n", encoding="utf-8")
        self.assertEqual(yk.lefthook_denetle(self.kok, yk.kos, self.yaz), 0)
        self.assertEqual(self.mesajlar, ["lefthook kancasi kurulu"])

    def test_git_deposu_degilse_atlanir(self) -> None:
        sahte = mock.Mock(return_value=sonuc(128))
        self.assertEqual(yk.lefthook_denetle(self.kok, sahte, self.yaz), 0)
        self.assertTrue(self.mesajlar[0].startswith("ATLANDI: lefthook"))

    def test_araclar_gitleaks_kodunu_verir_lefthook_uyarisi_kirmaz(self) -> None:
        with mock.patch("shutil.which", return_value=None):
            self.assertEqual(yk.araclar(self.kok, yk.kos, self.yaz), 0)


class GirisTesti(unittest.TestCase):
    def test_bilinmeyen_adim(self) -> None:
        with mock.patch("sys.stderr"):
            self.assertEqual(yk.main(["yok"]), 2)
            self.assertEqual(yk.main([]), 2)

    def test_adimlar_cagrilir(self) -> None:
        with mock.patch.dict(yk.ADIMLAR, {"is-akisi": lambda: 7}):
            self.assertEqual(yk.main(["is-akisi"]), 7)


if __name__ == "__main__":
    unittest.main()
