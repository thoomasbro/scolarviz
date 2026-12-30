import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

DATA_DIR = Path(os.getenv("SCOLARVIZ_DATA_DIR", PROJECT_ROOT / "data"))
RAW_DIR = DATA_DIR / "raw"
ETABLISSEMENTS_PATH = DATA_DIR / "etablissements.parquet"

# Fichiers statiques servis par le frontend (GitHub Pages)
PUBLIC_DATA_DIR = Path(
    os.getenv("SCOLARVIZ_PUBLIC_DATA_DIR", PROJECT_ROOT / "frontend/public/data")
)
