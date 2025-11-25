import argparse
import logging

from etl.constants import DATASETS
from etl.db import get_db_engine
from etl.export import export_to_sqlite
from etl.loader import load_dataset
from etl.transform import transform_data

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description="Scolarviz ETL Process")
    parser.add_argument(
        "--step",
        choices=["load", "transform", "export", "all"],
        default="all",
        help=("Step to run: 'load', 'transform', 'export', or 'all' (default)"),
    )
    args = parser.parse_args()

    logger.info(f"Starting ETL process (Step: {args.step})...")

    try:
        engine = get_db_engine()

        # 1. Extract & Load (Staging)
        if args.step in ["load", "all"]:
            logger.info("--- Starting Extract & Load ---")
            for name, url in DATASETS.items():
                logger.info(f"--- Processing {name} ---")
                try:
                    load_dataset(name, url, engine)
                except Exception:
                    logger.error(
                        f"Failed to process {name}. Continuing with next dataset."
                    )
                    continue
        else:
            logger.info("Skipping Extract & Load step.")

        # 2. Transform (Consolidate)
        if args.step in ["transform", "all"]:
            logger.info("--- Starting Transformation ---")
            transform_data(engine)
        else:
            logger.info("Skipping Transformation step.")

        # 3. Export (SQLite)
        if args.step in ["export", "all"]:
            logger.info("--- Starting Export ---")
            export_to_sqlite(engine)
        else:
            logger.info("Skipping Export step.")

    except Exception as e:
        logger.critical(f"ETL process failed: {e}")
        exit(1)

    logger.info("ETL process completed.")


if __name__ == "__main__":
    main()
