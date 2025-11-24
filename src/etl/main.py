import logging
from etl.config import load_config

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def main():
    logger.info("Starting ETL process...")
    config = load_config()
    
    # TODO: Implement ETL steps
    # extract()
    # transform()
    # load()
    
    logger.info("ETL process completed.")

if __name__ == "__main__":
    main()
