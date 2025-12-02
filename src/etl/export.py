import logging
import sqlite3
from pathlib import Path

import geopandas as gpd
import pandas as pd

logger = logging.getLogger(__name__)


def clean_percentage(val):
    if pd.isna(val):
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        # Replace comma with dot, remove %
        val = val.replace(",", ".").replace("%", "").strip()
        try:
            return float(val)
        except ValueError:
            return 0.0
    return 0.0


def export_to_sqlite(
    engine, output_path: str = "frontend/public/etablissements.sqlite"
):
    logger.info("Starting export to SQLite...")

    # Read from PostGIS
    query = "SELECT * FROM etablissements WHERE geometry IS NOT NULL"
    gdf = gpd.read_postgis(query, engine, geom_col="geometry")

    logger.info(f"Loaded {len(gdf)} rows from database.")

    # Normalize data (same as before)
    def map_type(nature):
        if not nature:
            return "AUTRE"
        nature = nature.upper()
        if "ECOLE" in nature:
            return "PRIMAIRE"
        elif "COLLEGE" in nature:
            return "COLLEGE"
        elif "LYCEE" in nature:
            return "LYCEE"
        return "AUTRE"

    gdf["type"] = gdf["type_etablissement"].apply(map_type)

    def map_sector(secteur):
        if not secteur:
            return "public"
        return "prive" if "privé" in secteur.lower() else "public"

    gdf["sector"] = gdf["secteur"].apply(map_sector)

    gdf["address"] = (
        gdf["adresse"].fillna("")
        + ", "
        + gdf["code_postal"].fillna("")
        + " "
        + gdf["commune"].fillna("")
    )

    gdf["ips"] = gdf["ips"].fillna(0)
    gdf["effectifs"] = gdf["effectifs"].fillna(0)
    gdf["etp_enseignants"] = gdf["etp_enseignants"].fillna(0)

    gdf["reussiteExamen"] = 0.0
    mask_college = gdf["type"] == "COLLEGE"
    mask_lycee = gdf["type"] == "LYCEE"

    if "taux_reussite_dnb" in gdf.columns:
        gdf["taux_reussite_dnb"] = gdf["taux_reussite_dnb"].apply(clean_percentage)
        gdf.loc[mask_college, "reussiteExamen"] = gdf.loc[
            mask_college, "taux_reussite_dnb"
        ].fillna(0)

    if "taux_reussite_bac" in gdf.columns:
        gdf["taux_reussite_bac"] = gdf["taux_reussite_bac"].apply(clean_percentage)
        gdf.loc[mask_lycee, "reussiteExamen"] = gdf.loc[
            mask_lycee, "taux_reussite_bac"
        ].fillna(0)

    # IVAC Columns handling
    ivac_cols = [
        "dnb_taux_reussite",
        "dnb_va_taux_reussite",
        "dnb_note_ecrit",
        "dnb_va_note_ecrit",
        "dnb_taux_acces",
        "dnb_part_presents",
    ]
    for col in ivac_cols:
        if col not in gdf.columns:
            gdf[col] = 0.0
        else:
            gdf[col] = pd.to_numeric(gdf[col], errors="coerce").fillna(0.0)

    gdf["valeurAjoutee"] = 0.0

    if "dnb_va_taux_reussite" in gdf.columns:
        gdf["dnb_va_taux_reussite"] = pd.to_numeric(
            gdf["dnb_va_taux_reussite"], errors="coerce"
        )
        gdf.loc[mask_college, "valeurAjoutee"] = gdf.loc[
            mask_college, "dnb_va_taux_reussite"
        ].fillna(0)

    if "bac_va_taux_reussite" in gdf.columns:
        gdf["bac_va_taux_reussite"] = pd.to_numeric(
            gdf["bac_va_taux_reussite"], errors="coerce"
        )
        gdf.loc[mask_lycee, "valeurAjoutee"] = gdf.loc[
            mask_lycee, "bac_va_taux_reussite"
        ].fillna(0)

    # Select columns
    cols_to_keep = [
        "uai",
        "nom",
        "type",
        "sector",
        "address",
        "latitude",
        "longitude",
        "ips",
        "reussiteExamen",
        "valeurAjoutee",
        "effectifs",
        "etp_enseignants",
        # Add IVAC columns
        "dnb_taux_reussite",
        "dnb_va_taux_reussite",
        "dnb_note_ecrit",
        "dnb_va_note_ecrit",
        "dnb_taux_acces",
        "dnb_part_presents",
        "commune",
    ]

    rename_map = {
        "uai": "id",
        "nom": "name",
        "latitude": "lat",
        "longitude": "lng",
        "etp_enseignants": "personnel",
        "commune": "city",
    }

    df_export = gdf[cols_to_keep].rename(columns=rename_map)

    # Ensure output directory exists
    output_file = Path(output_path)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    # Remove existing file
    if output_file.exists():
        output_file.unlink()

    # Connect to SQLite
    conn = sqlite3.connect(output_file)

    # Write table
    df_export.to_sql("schools", conn, index=False)

    # Create standard indexes for bounding box queries
    # RTree is not supported in the default sql.js build,
    # so we use standard B-Tree indexes.
    logger.info("Creating indexes...")
    cursor = conn.cursor()

    cursor.execute("CREATE INDEX idx_lat ON schools(lat)")
    cursor.execute("CREATE INDEX idx_lng ON schools(lng)")

    # Create FTS5 table
    # We use a standard FTS table (not external content) because
    # our ID is a string (UAI)
    # and FTS rowid must be an integer. We store the ID as
    # an UNINDEXED column to join back.
    logger.info("Creating FTS5 table...")
    cursor.execute(
        "CREATE VIRTUAL TABLE schools_fts USING fts5(name, city, id UNINDEXED)"
    )

    # Populate FTS5 table
    cursor.execute(
        "INSERT INTO schools_fts(name, city, id) SELECT name, city, id FROM schools"
    )

    # Create triggers to keep FTS in sync
    cursor.execute(
        """
        CREATE TRIGGER schools_ai AFTER INSERT ON schools BEGIN
            INSERT INTO schools_fts(name, city, id) 
                VALUES (new.name, new.city, new.id);
        END;
    """
    )
    cursor.execute(
        """
        CREATE TRIGGER schools_ad AFTER DELETE ON schools BEGIN
            INSERT INTO schools_fts(schools_fts, name, city, id) 
                VALUES('delete', old.name, old.city, old.id);
        END;
    """
    )
    cursor.execute(
        """
        CREATE TRIGGER schools_au AFTER UPDATE ON schools BEGIN
            INSERT INTO schools_fts(schools_fts, name, city, id) 
                VALUES('delete', old.name, old.city, old.id);
            INSERT INTO schools_fts(name, city, id) 
            VALUES (new.name, new.city, new.id);
        END;
    """
    )

    conn.commit()
    conn.close()

    logger.info(f"Exported to SQLite: {output_file}")
