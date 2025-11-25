import os

from dotenv import load_dotenv

load_dotenv()


def load_config():
    return {
        "postgres_user": os.getenv("POSTGRES_USER", "postgres"),
        "postgres_password": os.getenv("POSTGRES_PASSWORD", "postgres"),
        "postgres_db": os.getenv("POSTGRES_DB", "scolarviz"),
        "postgres_host": os.getenv("POSTGRES_HOST", "localhost"),
        "postgres_port": os.getenv("POSTGRES_PORT", "5432"),
    }
