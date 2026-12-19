import os
from pathlib import Path

def _load_dotenv():
    """Tiny .env loader (no extra dependency). Real env vars win."""
    for p in (Path(__file__).resolve().parents[1] / ".env", Path.cwd() / ".env"):
        if p.exists():
            for line in p.read_text().splitlines():
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
            break
_load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./natural_bazar.db")
# Hosts like Render hand out postgres:// URLs; SQLAlchemy needs the psycopg driver named.
for _prefix in ("postgres://", "postgresql://"):
    if DATABASE_URL.startswith(_prefix):
        DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len(_prefix):]
        break
DEBUG = os.getenv("DEBUG", "true").lower() in ("1", "true", "yes")
JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-change-me-in-production")
JWT_EXPIRE_DAYS = int(os.getenv("JWT_EXPIRE_DAYS", "30"))
CORS_ORIGINS = [o.strip() for o in os.getenv(
    "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001").split(",") if o.strip()]
# Seed: one source of truth in the frontend, overridable.
SEED_PATH = os.getenv("SEED_PATH") or str(
    Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "seed.json")
