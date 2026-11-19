import json
import subprocess
import sys
from pathlib import Path

import pytest

import iz
from iz import defter

TD = Path(__file__).resolve().parents[2] / "testdata"
GIRDILER = json.loads((TD / "defter_girdi.json").read_text(encoding="utf-8"))


def uret(yol):
    for g in GIRDILER:
        defter.ekle(yol, g["tur"], g["ozne"], g["karar"], g["gerekce"], g["kim"], g["anahtar"], g["zaman"])


def test_altin_defter_ayni_bayt(tmp_path):
    uret(tmp_path / "d.jsonl")
    assert (tmp_path / "d.jsonl").read_bytes() == (TD / "defter_altin.jsonl").read_bytes()


def test_altin_dogrulanir():
    assert defter.dogrula(TD / "defter_altin.jsonl") == []


def test_bozuk_satir_numarasi():
    beklenen = (TD / "defter_bozuk.beklenen").read_text().strip()
    assert defter.dogrula(TD / "defter_bozuk.jsonl") == [beklenen]


def test_anahtar_tekrari_reddedilir(tmp_path):
    uret(tmp_path / "d.jsonl")
    with pytest.raises(defter.DefterHatasi):
        defter.ekle(tmp_path / "d.jsonl", "t", "o", "k", "g", "kim", GIRDILER[0]["anahtar"])


def test_zincir_kirilirsa(tmp_path):
    p = tmp_path / "d.jsonl"
    uret(p)
    s = p.read_text(encoding="utf-8").split("\n")
    del s[1]
    p.write_text("\n".join(s), encoding="utf-8")
    assert defter.dogrula(p)[0].startswith("satır 2")


def test_maskeleme():
    for c in json.loads((TD / "maskele.json").read_text(encoding="utf-8")):
        assert iz.maskele(c["girdi"]) == c["beklenen"]


def test_adim_koken_kontrol(tmp_path):
    g, c = tmp_path / "g.txt", tmp_path / "c.txt"
    g.write_text("girdi")
    kok = tmp_path / ".iz"
    with iz.adim("uret", girdiler=[g], nitelikler={"token": "abc"}, kok=kok, kosu="K1") as a:
        with iz.adim("ic", kok=kok, kosu="K1"):
            pass
        c.write_text("cikti")
        a.cikti(c)
    with pytest.raises(ValueError):
        with iz.adim("bozuk", kok=kok, kosu="K1"):
            raise ValueError("x")
    kay = [json.loads(s) for s in (kok / "kosular/K1.jsonl").read_text().splitlines()]
    ic = next(k for k in kay if k["ad"] == "ic")
    ana = next(k for k in kay if k["ad"] == "uret")
    assert ic["ust"] == ana["adim"] and ana["ust"] is None
    assert ana["nitelikler"]["token"] == "***" and ana["cikti"][0]["sha256"]
    assert next(k for k in kay if k["ad"] == "bozuk")["hata"] == "ValueError"
    agac = iz.koken(c, kok)
    assert agac["uretici"]["ad"] == "uret"
    assert agac["uretici"]["girdiler"][0]["dosya"] == str(g)
    assert "uret" in iz.markdown(agac)
    assert iz.eksik_adimlar(kok, "K1", ["uret", "bozuk", "yok"]) == ["bozuk", "yok"]


def test_cli_kontrol(tmp_path):
    kok = tmp_path / ".iz"
    with iz.adim("a", kok=kok, kosu="K2"):
        pass

    def calis(gerekli):
        return subprocess.run(
            [sys.executable, "-m", "iz", "--kok", str(kok), "kontrol", "--kosu", "K2", "--gerekli", gerekli],
            capture_output=True, text=True).returncode

    assert calis("a") == 0
    assert calis("a,b") == 1


def test_uuid7():
    u = iz.uuid7()
    assert u[14] == "7" and len(u) == 36


def test_cli_koken(tmp_path):
    # Paket koken fonksiyonu koken modülünü gölgeler; CLI fonksiyonu doğrudan almalı.
    kok, c = tmp_path / ".iz", tmp_path / "c.txt"
    with iz.adim("uret", kok=kok, kosu="K3") as a:
        c.write_text("cikti")
        a.cikti(c)
    r = subprocess.run([sys.executable, "-m", "iz", "--kok", str(kok), "koken", str(c), "--bicim", "md"],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert "uret" in r.stdout
