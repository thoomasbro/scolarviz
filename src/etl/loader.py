import logging

import geopandas as gpd
import pandas as pd
from sqlalchemy import text

logger = logging.getLogger(__name__)


def clean_column_names(df):
    """
    Clean column names to be PostgreSQL compatible:
    - Lowercase
    - Replace special chars with underscores
    - Truncate to 63 chars
    - Ensure uniqueness
    """
    # Normalize
    df.columns = df.columns.str.lower().str.replace(r"[ \-\.]", "_", regex=True)

    new_cols = []
    seen = set()

    for col in df.columns:
        # Truncate to 60 chars to leave room for suffix
        col_clean = col[:60]

        # Ensure uniqueness
        if col_clean in seen:
            i = 1
            while f"{col_clean}_{i}" in seen:
                i += 1
            col_clean = f"{col_clean}_{i}"

        seen.add(col_clean)
        new_cols.append(col_clean)

    df.columns = new_cols
    return df


def load_dataset(name: str, url: str, engine):
    """
    Downloads a parquet dataset from a URL and loads it into the PostgreSQL database.
    """
    logger.info(f"Processing dataset: {name}")

    try:
        # Read parquet directly from URL
        df = pd.read_parquet(url)
        logger.info(f"Loaded {name}: {len(df)} rows. Columns: {list(df.columns)}")

        # Clean column names
        df = clean_column_names(df)

        # Drop table if exists to avoid type conflicts
        with engine.connect() as conn:
            conn.execute(text(f"DROP TABLE IF EXISTS {name} CASCADE;"))
            conn.commit()

        # Special handling for geolocalisation to create geometry
        if name == "geolocalisation":
            # Ensure PostGIS extension exists
            with engine.connect() as conn:
                conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
                conn.commit()

            # Check for latitude/longitude columns
            # Common names in these datasets: 'latitude', 'longitude' or 'position'
            lat_col = next((col for col in df.columns if "latitude" in col), None)
            lon_col = next((col for col in df.columns if "longitude" in col), None)

            if lat_col and lon_col:
                logger.info(
                    f"Found coordinate columns: {lat_col}, {lon_col}. "
                    "Converting to GeoDataFrame."
                )
                gdf = gpd.GeoDataFrame(
                    df,
                    geometry=gpd.points_from_xy(df[lon_col], df[lat_col]),
                    crs="EPSG:4326",
                )
                # Write to PostGIS
                gdf.to_postgis(name, engine, if_exists="replace", index=False)
                logger.info(f"Successfully written {name} to PostGIS table '{name}'.")
                return
            else:
                logger.warning(
                    f"Could not find latitude/longitude columns in {name}. "
                    "Loading as standard table."
                )

        # Standard load for non-spatial or failed spatial conversion
        df.to_sql(name, engine, if_exists="replace", index=False)
        logger.info(f"Successfully written {name} to table '{name}'.")

    except Exception as e:
        logger.error(f"Error loading {name}: {e}")
        # We might not want to stop the whole process if one fails,
        # but for now let's log and re-raise
        raise e
