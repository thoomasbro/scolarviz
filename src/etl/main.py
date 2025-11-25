import argparse
import logging

from etl.constants import DATASETS
from etl.db import get_db_engine
from etl.loader import load_dataset
from etl.transform import transform_data

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description="Scolarviz ETL Process")
    parser.add_argument(
        "--step",
        choices=["load", "transform", "all"],
        default="all",
        help=(
            "Step to run: 'load' (extract/load), "
            "'transform' (consolidate), or 'all' (default)"
        ),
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

    except Exception as e:
        logger.critical(f"ETL process failed: {e}")
        exit(1)

    logger.info("ETL process completed.")


if __name__ == "__main__":
    main()
