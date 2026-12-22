"""Settings shared by the migration CLI and the ASGI app."""

import os
from dataclasses import dataclass
from ipaddress import ip_address
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]


def is_public_path(path: Path) -> bool:
    """Reject served assets and Vite's static copy source, including symlinks."""
    target = path.resolve()
    return any(target.is_relative_to((ROOT / folder).resolve()) for folder in ("public", "dist"))


@dataclass(frozen=True)
class Config:
    db: Path
    production: bool
    origin: str
    trusted_proxy: str = ""

    @classmethod
    def read(cls):
        env = os.environ.get("AAPDA_ENV", "development")
        if env not in {"production", "development"}:
            raise ValueError("AAPDA_ENV must be production or development")
        production = env == "production"
        origin = os.environ.get("AAPDA_ORIGIN", "").rstrip("/")
        url = urlsplit(origin)
        if (production or origin) and (
            url.scheme not in ({"https"} if production else {"http", "https"})
            or not url.hostname
            or url.username is not None
            or url.path
            or url.query
            or url.fragment
            or "*" in origin
            or "\\" in origin
            or "%" in origin
            or not origin.isascii()
            or any(ch.isspace() for ch in origin)
            or url.port == 0
        ):
            raise ValueError(
                "Set AAPDA_ORIGIN to the full application origin (HTTPS in production)."
            )
        path = Path(os.environ.get("AAPDA_DB", "data/aapda.sqlite3")).resolve()
        if path.is_dir() or is_public_path(path):
            raise ValueError("AAPDA_DB must point to a private file outside public and dist")
        proxy = os.environ.get("AAPDA_TRUSTED_PROXY", "")
        if proxy:
            try:
                address = ip_address(proxy)
                if not (address.is_private and not address.is_unspecified and "%" not in proxy):
                    raise ValueError
                proxy = str(address)
            except ValueError as exc:
                raise ValueError("AAPDA_TRUSTED_PROXY requires one private proxy IP") from exc
        return cls(path, production, origin, proxy)

    @property
    def cookie(self):
        return "__Host-aapda" if self.production else "aapda"
