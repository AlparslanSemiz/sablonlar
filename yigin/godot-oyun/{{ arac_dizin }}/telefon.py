"""Web surumunu yerel agda HTTPS ile sunar: Godot'nun web surumu guvenli baglanti ister.

Sertifikayi her acilista trustme uretir (gecici dizinde, 7 gun); telefon bu yuzden bir kez uyarir.
"""

from __future__ import annotations

import datetime as dt
import functools
import http.server
import socket
import ssl
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

from . import godot as gd

KAPI = 8443
TRUSTME = ("uvx", "--from", "trustme==1.2.1", "python", "-m", "trustme")


class _Isleyici(http.server.SimpleHTTPRequestHandler):
    """Derleme yenilenince telefon eski surumu onbellekten acmasin."""

    timeout = 30  # susan baglanti is parcacigini tutmasin

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class _Sunucu(http.server.ThreadingHTTPServer):
    """Telefon sertifikayi ilk gordugunde baglantiyi keser; o beklenen kopma iz dokumu yazmaz."""

    def handle_error(self, request: Any, client_address: Any) -> None:
        if not isinstance(sys.exc_info()[1], OSError):
            super().handle_error(request, client_address)


def yerel_adres() -> str:
    """Bilgisayarin yerel agdaki adresi; paket gonderilmez, yalniz yol tablosuna bakilir."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))
        except OSError:
            return "127.0.0.1"
        return s.getsockname()[0]


def baglam(adres: str) -> ssl.SSLContext:
    son = (dt.datetime.now(dt.UTC) + dt.timedelta(days=7)).strftime("%Y-%m-%d")
    with tempfile.TemporaryDirectory() as dizin:
        ayar = ["-q", "-i", adres, "-x", son, "-d", dizin]
        if subprocess.run([*TRUSTME, *ayar], check=False).returncode:
            raise gd.GodotHatasi("sertifika uretilemedi (uvx trustme)")
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(Path(dizin) / "server.pem", Path(dizin) / "server.key")
    return tls


def sunucu(dizin: Path, adres: str, kapi: int = KAPI) -> http.server.ThreadingHTTPServer:
    """Yalniz verilen adresi dinler; cagiran `serve_forever` ile acar."""
    isleyici = functools.partial(_Isleyici, directory=str(dizin))
    hizmet = _Sunucu((adres, kapi), isleyici)
    # El sikisma kabul dongusunde degil, istegin kendi is parcaciginda: bos bir baglanti kilitlemez.
    hizmet.socket = baglam(adres).wrap_socket(
        hizmet.socket, server_side=True, do_handshake_on_connect=False
    )
    return hizmet


def ac(dizin: Path) -> int:
    """Ctrl+C'ye dek sunar."""
    adres = yerel_adres()
    with sunucu(dizin, adres) as hizmet:
        print(f"Telefonda ac (ayni Wi-Fi): https://{adres}:{KAPI}/")
        print("Tarayici sertifika uyarisi verir: Gelismis > devam et. Kapatmak icin Ctrl+C.")
        try:
            hizmet.serve_forever()
        except KeyboardInterrupt:
            print("kapandi")
    return 0
