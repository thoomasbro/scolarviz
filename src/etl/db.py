from sqlalchemy import create_engine
from src.etl.config import load_config

def get_db_engine():
    config = load_config()
    user = config["postgres_user"]
    password = config["postgres_password"]
    host = config["postgres_host"]
    port = config["postgres_port"]
    db = config["postgres_db"]
    
    url = f"postgresql://{user}:{password}@{host}:{port}/{db}"
    return create_engine(url)
