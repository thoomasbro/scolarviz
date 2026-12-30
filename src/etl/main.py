import argparse
import logging

from etl.config import ETABLISSEMENTS_PATH, PUBLIC_DATA_DIR, RAW_DIR
from etl.constants import DATASETS
from etl.export import export_static
from etl.loader import load_dataset
from etl.transform import transform_data

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description="ETL Scolarviz")
    parser.add_argument(
        "--step",
        choices=["load", "transform", "export", "all"],
        default="all",
        help="Étape à exécuter : 'load', 'transform', 'export' ou 'all' (défaut)",
    )
    args = parser.parse_args()

    logger.info(f"Démarrage de l'ETL (étape : {args.step})...")

    try:
        # 1. Téléchargement des données brutes (Parquet)
        if args.step in ["load", "all"]:
            logger.info("--- Téléchargement ---")
            for name, url in DATASETS.items():
                try:
                    load_dataset(name, url, RAW_DIR)
                except Exception as e:
                    logger.error(f"Échec du traitement de {name} : {e}. On continue.")

        # 2. Consolidation (GeoParquet)
        if args.step in ["transform", "all"]:
            logger.info("--- Transformation ---")
            transform_data(RAW_DIR, ETABLISSEMENTS_PATH)

        # 3. Export statique (GeoParquet + PMTiles)
        if args.step in ["export", "all"]:
            logger.info("--- Export ---")
            export_static(ETABLISSEMENTS_PATH, PUBLIC_DATA_DIR)

    except Exception as e:
        logger.critical(f"Échec de l'ETL : {e}")
        exit(1)

    logger.info("ETL terminé.")


if __name__ == "__main__":
    main()
