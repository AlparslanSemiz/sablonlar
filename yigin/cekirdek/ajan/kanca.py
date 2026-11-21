"""Claude Code SubagentStop kancasi: kanca girdisini (stdin JSON) kayda cevirir.

Kanca asla ajani engellemez: bozuk girdi stderr'e yazilir, cikis 0 olur.
Ajan raporunda `BULGU: {"ozet": ..., "kanit": "dosya:satir"}` satirlari aday bulgu olur.
"""

import json
import re
from datetime import datetime
from pathlib import Path

from ajan import kayit

BULGU_SATIRI = re.compile(r"^BULGU:\s*(\{.*\})\s*$", re.MULTILINE)


def _metin(icerik: object) -> str:
    if isinstance(icerik, str):
        return icerik
    if isinstance(icerik, list):
        return "\n".join(str(p.get("text", "")) for p in icerik if isinstance(p, dict))
    return ""


def _gunluk(yol: str | None) -> list[dict[str, object]]:
    if not yol or not Path(yol).is_file():
        return []
    out: list[dict[str, object]] = []
    for satir in Path(yol).read_text(encoding="utf-8").splitlines():
        try:
            nesne = json.loads(satir)
        except json.JSONDecodeError:
            continue
        if isinstance(nesne, dict):
            out.append(nesne)
    return out


def _gunluk_yolu(girdi: dict[str, object]) -> list[dict[str, object]]:
    return _gunluk(str(girdi.get("agent_transcript_path") or girdi.get("transcript_path") or ""))


def _mesaj(satirlar: list[dict[str, object]], rol: str, *, son: bool) -> dict[str, object]:
    """Gunlukte `rol`un ilk (ya da son) mesaji; yoksa bos."""
    mesajlar = [
        m for s in satirlar if isinstance(m := s.get("message"), dict) and m.get("role") == rol
    ]
    if not mesajlar:
        return {}
    return mesajlar[-1] if son else mesajlar[0]


def _sure(satirlar: list[dict[str, object]]) -> float:
    zamanlar = [str(s["timestamp"]) for s in satirlar if s.get("timestamp")]
    if len(zamanlar) < 2:
        return 0.0
    try:
        bas, son = (
            datetime.fromisoformat(z.replace("Z", "+00:00")) for z in (zamanlar[0], zamanlar[-1])
        )
    except ValueError:
        return 0.0
    return (son - bas).total_seconds()


def bulgulari_ayikla(rapor: str) -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    for e in BULGU_SATIRI.finditer(rapor):
        try:
            nesne = json.loads(e.group(1))
        except json.JSONDecodeError:
            continue
        if isinstance(nesne, dict):
            out.append(nesne)
    return out


def kayda_cevir(girdi: dict[str, object], yol: Path | None = None) -> dict[str, object]:
    """Kanca girdisinden kayit; rapor `last_assistant_message`, yoksa gunlugun son ajan mesaji."""
    satirlar = _gunluk_yolu(girdi)
    son = _mesaj(satirlar, "assistant", son=True)
    ilk = _mesaj(satirlar, "user", son=False)
    rapor = str(girdi.get("last_assistant_message") or _metin(son.get("content")))
    alanlar: dict[str, object] = {
        "oturum": girdi.get("session_id", ""),
        "ajan_tipi": girdi.get("agent_type", ""),
        "model": son.get("model", ""),
        "gorev": _metin(ilk.get("content")),
        "sure_sn": _sure(satirlar),
        "sonuc": "tamam",
        "rapor": rapor,
    }
    return kayit.yeni_kayit(alanlar, bulgulari_ayikla(rapor), yol)
