"""Ortam degiskenlerinden okunan, acilista dogrulanan yapilandirma."""

from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """`APP_` onekli ortam degiskenleri ya da `.env` dosyasi. Gecersizse acilista patlar."""

    model_config = SettingsConfigDict(
        env_prefix="APP_",
        env_file=".env",
        extra="ignore",
        frozen=True,
    )

    db_path: Path = Path("data/notes.db")
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"


def load_settings() -> Settings:
    """Ayarlari okur; hatali deger `pydantic.ValidationError` firlatir."""
    return Settings()
