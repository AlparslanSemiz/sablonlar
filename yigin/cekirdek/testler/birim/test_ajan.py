"""Ajan kayit: maskeleme, kanca, FTS siralamasi, bulgu durumu ve bayatlik."""

import json
import os
import subprocess
import sys
from collections.abc import Iterator, Sequence
from concurrent.futures import ProcessPoolExecutor
from contextlib import contextmanager
from pathlib import Path

import pytest

from ajan import indeks, kanca, kayit

from betikler import gorev

KOK = Path(__file__).resolve().parents[2]


@pytest.fixture
def yol(tmp_path: Path) -> Path:
    return tmp_path / "kayit.jsonl"


def kaydet(yol: Path, kok: Path, rapor: str = "rapor", gorev: str = "gorev", **ek: object) -> dict:
    bulgular = ek.pop("bulgular", [])
    alanlar = {
        "oturum": "o1",
        "ajan_tipi": "gelistirici",
        "model": "m",
        "gorev": gorev,
        "sure_sn": 1.25,
        "sonuc": "tamam",
        "rapor": rapor,
    }
    return kayit.yeni_kayit(alanlar, bulgular, yol, kok)  # type: ignore[arg-type]


def test_maskeleme_eposta_jeton_ev_yolu() -> None:
    jeton = "ghp_" + "a" * 36
    ham = f"yaz kisi@example.com, {jeton}, /home/birisi/proje/x.py ve /Users/biri/y,"
    ham += " C:\\Users\\biri\\z"
    cikti = kayit.maskele(ham)
    for sizinti in ("kisi@example.com", jeton, "birisi", "/Users/biri/", "biri\\z"):
        assert sizinti not in cikti
    assert "~/proje/x.py" in cikti


def test_kayit_maskeli_yazilir_ve_ekler(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, rapor="mail kisi@example.com")
    kaydet(yol, tmp_path)
    satirlar = yol.read_text(encoding="utf-8").splitlines()
    assert [json.loads(s)["id"] for s in satirlar] == ["a0001", "a0002"]
    assert "kisi@example.com" not in satirlar[0]
    assert set(json.loads(satirlar[0])) >= {
        "zaman",
        "oturum",
        "ajan_tipi",
        "model",
        "gorev",
        "sure_sn",
        "sonuc",
        "rapor",
        "bulgular",
    }


def test_ajan_yalniz_aday_yazar(yol: Path, tmp_path: Path) -> None:
    k = kaydet(yol, tmp_path, bulgular=[{"ozet": "x", "kanit": "yok", "durum": "dogrulandi"}])
    assert k["bulgular"][0]["durum"] == "aday"  # type: ignore[index]


def test_isaretle_son_isaret_kazanir_ve_kayit_degismez(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, bulgular=[{"ozet": "a", "kanit": "k"}])
    ilk = yol.read_text(encoding="utf-8")
    kayit.isaretle("a0001/b1", "dogrulandi", yol)
    kayit.isaretle("a0001/b1", "yanlis", yol)
    assert kayit.durumlar(yol)["a0001/b1"] == "yanlis"
    assert yol.read_text(encoding="utf-8").startswith(ilk)
    with pytest.raises(kayit.KayitError):
        kayit.isaretle("a0001/b1", "belki", yol)
    with pytest.raises(kayit.KayitError):
        kayit.isaretle("a0001/b9", "yanlis", yol)


def test_fts_siralama_deterministik(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, rapor="kutuphane kutuphane kutuphane", gorev="x")
    kaydet(yol, tmp_path, rapor="kutuphane", gorev="x")
    kaydet(yol, tmp_path, rapor="kutuphane", gorev="x")
    kaydet(yol, tmp_path, rapor="baska", gorev="x")
    ilk = indeks.ara("kutuphane", yol)
    assert [k for k, _, _ in ilk] == ["a0001", "a0002", "a0003"]  # skor, esitlikte kimlik
    assert ilk[0][1] <= ilk[1][1] == ilk[2][1]
    assert indeks.ara("kutuphane", yol) == ilk
    assert indeks.ara('"NEAR( ) AND', yol) == []  # ozel karakter sozdizimi hatasi vermez


def test_fts_bulguyu_durumuyla_bulur(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, rapor="temiz", bulgular=[{"ozet": "sizinti var", "kanit": "x.py:1"}])
    kayit.isaretle("a0001/b1", "dogrulandi", yol)
    assert indeks.ara("sizinti", yol)[0][0::2] == ("a0001/b1", "dogrulandi")


def test_bayatlik_kod_degisince(yol: Path, tmp_path: Path) -> None:
    kod = tmp_path / "m.py"
    kod.write_text("a = 1\nb = 2\n", encoding="utf-8")
    kaydet(
        yol,
        tmp_path,
        bulgular=[{"ozet": "b yanlis", "kanit": "m.py:2"}, {"ozet": "kanitsiz", "kanit": "-"}],
    )
    assert kayit.bayat_isaretle(yol, tmp_path) == []
    kod.write_text("a = 1\nb = 3\n", encoding="utf-8")
    assert kayit.bayat_isaretle(yol, tmp_path) == ["a0001/b1"]
    assert kayit.durumlar(yol) == {"a0001/b1": "bayat", "a0001/b2": "aday"}
    assert kayit.bayat_isaretle(yol, tmp_path) == []  # bayat tekrar islenmez


def test_kok_disi_kanit_sha_almaz(tmp_path: Path) -> None:
    assert kayit.satir_sha("../../etc/passwd:1", tmp_path) is None


def girdi_yaz(tmp_path: Path) -> dict[str, object]:
    gunluk = tmp_path / "ajan.jsonl"
    rapor = 'bitti\nBULGU: {"ozet": "sorun", "kanit": "m.py:1"}\nBULGU: bozuk'
    satirlar = [
        {
            "timestamp": "2026-11-20T10:00:00Z",
            "message": {"role": "user", "content": "lint duzelt"},
        },
        {
            "timestamp": "2026-11-20T10:00:30Z",
            "message": {
                "role": "assistant",
                "model": "claude-x",
                "content": [{"type": "text", "text": rapor}],
            },
        },
    ]
    gunluk.write_text("\n".join(json.dumps(s) for s in satirlar), encoding="utf-8")
    return {
        "session_id": "oturum-1",
        "agent_type": "gelistirici",
        "agent_transcript_path": str(gunluk),
    }


def test_kanca_sahte_girdiyle_kayit(yol: Path, tmp_path: Path) -> None:
    k = kanca.kayda_cevir(girdi_yaz(tmp_path), yol)
    assert (k["oturum"], k["ajan_tipi"], k["model"], k["gorev"], k["sure_sn"]) == (
        "oturum-1",
        "gelistirici",
        "claude-x",
        "lint duzelt",
        30.0,
    )
    assert [b["ozet"] for b in k["bulgular"]] == ["sorun"]  # type: ignore[attr-defined]
    assert kayit.kayitlar(yol)[0]["id"] == "a0001"


def calistir(
    *argv: str, stdin: str = "", ortam: dict[str, str] | None = None
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "ajan", *argv],
        input=stdin,
        capture_output=True,
        text=True,
        cwd=KOK,
        env={**os.environ, **(ortam or {})},
        check=False,
    )


def test_kanca_betigi_stdin_json_ve_bozuk_girdi_engellemez(yol: Path, tmp_path: Path) -> None:
    ortam = {"AJAN_KAYIT": str(yol)}
    ok = calistir("kanca", stdin=json.dumps(girdi_yaz(tmp_path)), ortam=ortam)
    assert ok.returncode == 0
    assert len(kayit.kayitlar(yol)) == 1
    bozuk = calistir("kanca", stdin="{degil json", ortam=ortam)
    assert (bozuk.returncode, "kayit yazilmadi" in bozuk.stderr) == (0, True)
    assert len(kayit.kayitlar(yol)) == 1


def test_gorev_ajan_yonlendirir() -> None:
    cagrilar: list[list[str]] = []

    def sahte(argv: Sequence[str], _env: dict[str, str]) -> int:
        cagrilar.append(list(argv))
        return 0

    assert gorev.main(["ajan", "ara", "x"], sahte) == 0
    assert cagrilar == [[gorev.PY, "-m", "ajan", "ara", "x"]]


def test_cli_ara_isaretle_bayat(yol: Path, tmp_path: Path) -> None:
    ortam = {"AJAN_KAYIT": str(yol)}
    kaydet(yol, tmp_path, bulgular=[{"ozet": "denetim bulgusu", "kanit": "-"}])
    assert calistir("ara", "denetim", ortam=ortam).stdout.startswith("a0001/b1\t")
    assert calistir("isaretle", "a0001/b1", "yanlis", ortam=ortam).stdout == "a0001/b1\tyanlis\n"
    assert calistir("isaretle", "a0001/b1", "x", ortam=ortam).returncode == 1
    assert calistir("bayat", ortam=ortam).returncode == 0
    assert calistir(ortam=ortam).returncode == 2


def _toplu_yaz(yol: str, adet: int) -> None:
    for _ in range(adet):
        kayit.yeni_kayit({"gorev": "g"}, [], Path(yol))


def test_cok_surecli_kimlik_tekil(yol: Path) -> None:
    with ProcessPoolExecutor(max_workers=6) as havuz:
        list(havuz.map(_toplu_yaz, [str(yol)] * 6, [25] * 6))
    kimlikler = [k["id"] for k in kayit.kayitlar(yol)]
    assert len(kimlikler) == 150
    assert len(set(kimlikler)) == 150


def test_bozuk_satir_atlanir_uyarilir_kanca_yazar(
    yol: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    kaydet(yol, tmp_path, rapor="ilk")
    with yol.open("a", encoding="utf-8") as f:
        f.write('{"id": "a0002", yarim')  # kesik yazim, satir sonu yok
    assert [k["id"] for k in kayit.kayitlar(yol)] == ["a0001"]
    assert f"{yol.name}:2" in capsys.readouterr().err
    assert indeks.ara("ilk", yol)[0][0] == "a0001"  # ara traceback vermez
    k = kanca.kayda_cevir(girdi_yaz(tmp_path), yol)  # kanca bozuk dosyaya da yazar
    assert k["id"] == "a0002"
    assert [x["id"] for x in kayit.kayitlar(yol)] == ["a0001", "a0002"]


def test_ev_yolu_onek_olarak_bozulmaz(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Path, "home", lambda: Path("/srv/alp"))
    cikti = kayit.maskele("a /srv/alp/x b /srv/alparslan/y c /home/alparslan/z d /srv/alp")
    assert cikti == "a ~/x b /srv/alparslan/y c ~/z d ~"


def test_duz_metin_sirlar_maskelenir() -> None:
    hex_anahtar = "0123456789abcdef" * 2
    git_sha = "a" * 40
    # parcali yazilir: depoda sir bicimli dizge kalmasin (kabul testi 13)
    slack = "xo" + "xb-1234567890-abcdefghij"
    ham = f"password=hunter2 api_key: abc123xyz {slack} {hex_anahtar} {git_sha}"
    cikti = kayit.maskele(ham)
    for sizinti in ("hunter2", "abc123xyz", slack[:15], hex_anahtar):
        assert sizinti not in cikti
    assert git_sha in cikti
    assert "password=***" in cikti


def test_aralik_kaniti_sha_ve_bayatlik(yol: Path, tmp_path: Path) -> None:
    kod = tmp_path / "m.py"
    kod.write_text("a = 1\nb = 2\nc = 3\n", encoding="utf-8")
    kaydet(yol, tmp_path, bulgular=[{"ozet": "aralik", "kanit": "m.py:2-3"}])
    assert kayit.satir_sha("m.py:3-2", tmp_path) is None
    assert kayit.bayat_isaretle(yol, tmp_path) == []
    kod.write_text("a = 1\nb = 2\nc = 4\n", encoding="utf-8")
    assert kayit.bayat_isaretle(yol, tmp_path) == ["a0001/b1"]


def test_tirnakli_sirlar_maskelenir() -> None:
    cikti = kayit.maskele("""{"token": "abc123"} password='abc' secret = "xyz789" """)
    for sizinti in ("abc123", "'abc'", "xyz789"):
        assert sizinti not in cikti
    assert '"token": "***' in cikti


def test_sha256_ve_md5_ozeti_korunur_cimri_hex_maskelenir() -> None:
    sha = "ab" * 32
    md5 = "cd" * 16
    cikti = kayit.maskele(f"sha256 {sha} sha256:{sha} md5 {md5} anahtar {sha}")
    assert cikti.count(sha) == 2
    assert cikti.count(md5) == 1
    assert cikti.endswith("anahtar ***")


def test_seyrek_kimlik_max_arti_bir(yol: Path, tmp_path: Path) -> None:
    yol.write_text(json.dumps({"id": "a0003", "bulgular": []}) + "\n", encoding="utf-8")
    assert kaydet(yol, tmp_path)["id"] == "a0004"


def test_aralik_tavani(tmp_path: Path) -> None:
    (tmp_path / "m.py").write_text("x\n" * 300, encoding="utf-8")
    assert kayit.satir_sha(f"m.py:1-{kayit.MAX_ARALIK}", tmp_path) is not None
    assert kayit.satir_sha(f"m.py:1-{kayit.MAX_ARALIK + 1}", tmp_path) is None


def test_bozuk_satir_uyarisi_bir_kez(
    yol: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    kaydet(yol, tmp_path, bulgular=[{"ozet": "a", "kanit": "-"}])
    with yol.open("a", encoding="utf-8") as f:
        f.write("bozuk\n")
    kayit.bayat_isaretle(yol, tmp_path)  # durumlar + kayitlar: iki okuma
    indeks.ara("a", yol)
    assert capsys.readouterr().err.count(f"{yol.name}:2") == 1


def test_ozet_istisnasi_yalniz_tam_uzunlukta() -> None:
    for ham in (
        "sha256 " + "ab" * 16,
        "sha256 " + "ab" * 50,
        "md5 " + "ab" * 20,
        "MD5 " + "ab" * 20,
        "sha256 " + "ab" * 32 + "ab",
        "md5 " + "ab" * 16 + "a",
    ):
        assert "ab" * 8 not in kayit.maskele(ham), ham
    tam = "sha256:" + "ab" * 32
    assert kayit.maskele(tam) == tam
    assert kayit.maskele("MD5 " + "ab" * 16) == "MD5 " + "ab" * 16


def test_tirnakli_deger_bosluklu_tamamen_maskelenir() -> None:
    cikti = kayit.maskele('{"password":"hun ter2", "api_key": \'a b c\'} ardindan')
    assert "hun" not in cikti
    assert "ter2" not in cikti
    assert "a b c" not in cikti
    assert cikti == '{"password":"***", "api_key": \'***\'} ardindan'


def _toplu_isaretle(yol: str, kimlikler: list[str]) -> None:
    for k in kimlikler:
        kayit.isaretle(k, "dogrulandi", Path(yol))


def test_paralel_isaretle_satirlar_bozulmaz(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, bulgular=[{"ozet": "a", "kanit": "-"}])
    # her surec cok sayida isaret yazar; kilitsiz yazimda satirlar birbirine karisir
    with ProcessPoolExecutor(max_workers=6) as havuz:
        list(havuz.map(_toplu_isaretle, [str(yol)] * 6, [["a0001/b1"] * 40] * 6))
    satirlar = yol.read_text(encoding="utf-8").splitlines()
    assert len(satirlar) == 1 + 240
    assert all(json.loads(s) for s in satirlar)
    assert kayit.durumlar(yol)["a0001/b1"] == "dogrulandi"


def test_isaretle_yazimi_kilit_altinda(
    yol: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    kaydet(yol, tmp_path, bulgular=[{"ozet": "a", "kanit": "-"}])
    olaylar: list[str] = []
    gercek_kilit, gercek_ekle = kayit._kilit, kayit.ekle

    @contextmanager
    def izli_kilit(hedef: Path) -> Iterator[None]:
        olaylar.append("kilit-ac")
        with gercek_kilit(hedef):
            yield
        olaylar.append("kilit-kapat")

    def izli_ekle(k: dict[str, object], hedef: Path | None = None) -> None:
        olaylar.append("ekle")
        gercek_ekle(k, hedef)

    monkeypatch.setattr(kayit, "_kilit", izli_kilit)
    monkeypatch.setattr(kayit, "ekle", izli_ekle)
    kayit.isaretle("a0001/b1", "yanlis", yol)
    assert olaylar == ["kilit-ac", "ekle", "kilit-kapat"]


def test_onekli_sir_adlari_bearer_ve_adres_parolasi_maskelenir() -> None:
    # parcali yazilir: depoda sir bicimli dizge kalmasin (kabul testi 13)
    opak = "opak" + "jeton1234"
    ham = 'DB_PASSWORD=hunter2xyz GITHUB_TOKEN=abc123def "client_secret": "s3cr3tdeger"'
    ham += f" token: Bearer {opak}"
    ham += " postgres://kul:" + "gizliparola" + "@sunucu/db redis://:" + "boskullanici" + "@yerel"
    cikti = kayit.maskele(ham)
    for sizinti in ("hunter2xyz", "abc123def", "s3cr3tdeger", opak, "gizliparola", "boskul"):
        assert sizinti not in cikti, sizinti
    assert "DB_PASSWORD=***" in cikti
    assert "postgres://kul:***@sunucu/db" in cikti
    komsu = kayit.maskele('{"url":"http://localhost:8080","password":"P@' + 'ssw0rd!"}')
    assert "ssw0rd" not in komsu
    assert "http://localhost:8080" in komsu
    ek = (
        "şifre=" + "gizli123",
        "Authorization: Basic " + "dXNlcjpwYXNz",
        '"password": "ab\\"kuyruk9"',
    )
    for ham3 in ek:
        cikti3 = kayit.maskele(ham3)
        assert not [p for p in ("gizli123", "dXNlcjpwYXNz", "kuyruk9") if p in cikti3], ham3
    assert "abc/def" not in kayit.maskele("postgres://kul:" + "abc/def" + "@sunucu/db")
    for ham2 in (
        "http://localhost:8080/cb?password=P@" + "ssw0rd",
        "http://h:8080,password=P@" + "ssw0rd",
    ):
        assert "ssw0rd" not in kayit.maskele(ham2), ham2
    noktali = kayit.maskele("postgres://kul:" + "Gizli!deger#9" + "@db.example.com/x")
    assert noktali == "postgres://kul:***@db.example.com/x"


def test_unicode_satir_ayirici_kaydi_bolmez(yol: Path, tmp_path: Path) -> None:
    kaydet(yol, tmp_path, rapor="bir\u2028iki\u0085uc\u2029dort")
    kaydet(yol, tmp_path, rapor="son")
    assert [k["id"] for k in kayit.kayitlar(yol)] == ["a0001", "a0002"]


def test_uzun_metin_kesilir_kesim_yanindaki_yarim_sir_cikmaz() -> None:
    # PEM blogu maskelenince metin kisalir; ham kesimde yarim kalan jeton ciktiya girmemeli
    pem = "-----BEGIN " + "PRIVATE KEY-----" + "A" * 3000 + "-----END " + "PRIVATE KEY-----"
    yarim = "gh" + "p_" + "b" * 10
    ham = pem + " " + "x" * (kayit.RAPOR_TAVANI + kayit.KESIM_PAYI - len(pem) - 1 - len(yarim))
    cikti = kayit.maskele(ham + yarim + "b" * 30)
    assert "A" * 10 not in cikti
    assert yarim not in cikti
    assert cikti.endswith("…")


def test_yetki_basligi_kapanmayan_tirnak_ve_rakamla_baslayan_adres_parolasi() -> None:
    girdiler = (
        "Authorization: Token " + "tk9degeri",
        "Authorization: Digest username=u, response=" + "tk9degeri",
        '"password": "' + "tk9degeri",
        '"password": "ab' + "\\",
        "ftp://kul:" + "123,tk9degeri" + "@sunucu",
        'Authorization: Token token="' + 'tk9degeri"',
        "AUTHORIZATION_HEADER=Token " + "tk9degeri",
        '"password": "ab\\"' + "tk9degeri",
        "password='" + "tk9degeri",
    )
    for ham in girdiler:
        cikti = kayit.maskele(ham)
        assert "tk9degeri" not in cikti, ham
        assert "***" in cikti, ham
    assert kayit.maskele("http://sunucu:8080/yol") == "http://sunucu:8080/yol"


def test_dosya_olmayan_kanit_maskelenir(tmp_path: Path) -> None:
    bulgu = kayit.bulgu_hazirla({"ozet": "o", "kanit": "token:" + "123456"}, 1, tmp_path)
    assert "123456" not in str(bulgu["kanit"])
