"""Vulture beyaz listesi: dolayli kullanilan adlar. Her satir gerekcesiyle eklenir."""

from app.shared.config import Settings
from tests.integration.test_cli import isolated_env

_ = Settings.model_config  # pydantic sinif niteligini yansima ile okur
_ = isolated_env  # pytest autouse fixture'u, cagrisi gorunmez
