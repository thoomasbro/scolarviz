import logging
from pathlib import Path

import pandas as pd

logger = logging.getLogger(__name__)


def clean_column_names(df):
    """
    Normalise les noms de colonnes :
    - minuscules
    - caractères spéciaux remplacés par des underscores
    - tronqués à 60 caractères
    - uniques
    """
    df.columns = df.columns.str.lower().str.replace(r"[ \-\.]", "_", regex=True)

    new_cols = []
    seen = set()

    for col in df.columns:
        col_clean = col[:60]

        if col_clean in seen:
            i = 1
            while f"{col_clean}_{i}" in seen:
                i += 1
            col_clean = f"{col_clean}_{i}"

        seen.add(col_clean)
        new_cols.append(col_clean)

    df.columns = new_cols
    return df


def load_dataset(name: str, url: str, raw_dir: Path) -> Path:
    """
    Télécharge un jeu de données Parquet et l'enregistre dans `raw_dir/<name>.parquet`.
    """
    logger.info(f"Traitement du jeu de données : {name}")

    df = pd.read_parquet(url)
    logger.info(f"{name} chargé : {len(df)} lignes. Colonnes : {list(df.columns)}")

    df = clean_column_names(df)

    raw_dir.mkdir(parents=True, exist_ok=True)
    output_path = raw_dir / f"{name}.parquet"
    df.to_parquet(output_path, index=False)
    logger.info(f"{name} enregistré dans {output_path}.")
    return output_path
