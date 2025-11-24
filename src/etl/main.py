import logging
from etl.config import load_config
from etl.constants import DATASETS
from etl.db import get_db_engine
from etl.loader import load_dataset

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def main():
    logger.info("Starting ETL process...")
    
    try:
        engine = get_db_engine()
        
        for name, url in DATASETS.items():
            logger.info(f"--- Processing {name} ---")
            try:
                load_dataset(name, url, engine)
            except Exception as e:
                logger.error(f"Failed to process {name}. Continuing with next dataset.")
                continue
                
    except Exception as e:
        logger.critical(f"ETL process failed: {e}")
        exit(1)
    
    logger.info("ETL process completed.")

if __name__ == "__main__":
    main()
