import json
import logging
import shutil
import subprocess
import tempfile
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


# Attributs embarqués dans les tuiles vectorielles (le détail est lu dans le
# GeoParquet côté navigateur).
TILE_PROPERTIES = ["id", "name", "type", "sector"]

# En dessous de ce zoom, tippecanoe regroupe les points proches en clusters.
CLUSTER_MAXZOOM = 9


def normalize(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Prépare les colonnes attendues par le frontend."""
    gdf = gdf[gdf.geometry.notna() & ~gdf.geometry.is_empty].copy()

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

    text_cols = {"uai", "nom", "type", "sector", "address", "commune"}
    numeric_cols = [c for c in cols_to_keep if c not in text_cols]
    gdf[numeric_cols] = gdf[numeric_cols].apply(pd.to_numeric, errors="coerce")
    gdf[numeric_cols] = gdf[numeric_cols].astype("float64")

    return gdf[cols_to_keep + ["geometry"]].rename(columns=rename_map)


def write_geojsonseq(gdf: gpd.GeoDataFrame, path: Path) -> None:
    """Écrit les points en GeoJSON délimité par lignes (entrée de tippecanoe)."""
    with path.open("w", encoding="utf-8") as f:
        for row in gdf[TILE_PROPERTIES + ["lng", "lat"]].itertuples(index=False):
            props = {k: getattr(row, k) for k in TILE_PROPERTIES}
            feature = {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [row.lng, row.lat]},
                "properties": props,
            }
            f.write(json.dumps(feature, ensure_ascii=False) + "\n")


def build_pmtiles(geojsonseq_path: Path, output_path: Path) -> None:
    tippecanoe = shutil.which("tippecanoe")
    if tippecanoe is None:
        raise RuntimeError(
            "tippecanoe est introuvable : installez-le "
            "(brew install tippecanoe / apt install tippecanoe)."
        )

    cmd = [
        tippecanoe,
        "--output",
        str(output_path),
        "--force",
        "--layer=etablissements",
        "--minimum-zoom=0",
        "--maximum-zoom=13",
        "--drop-rate=1",
        "--cluster-distance=60",
        f"--cluster-maxzoom={CLUSTER_MAXZOOM}",
        "--no-tile-size-limit",
        "--quiet",
        str(geojsonseq_path),
    ]
    logger.info(f"Génération des PMTiles : {' '.join(cmd)}")
    subprocess.run(cmd, check=True)


def export_static(input_path: Path, output_dir: Path) -> None:
    """
    Produit les fichiers statiques servis par GitHub Pages :
    - etablissements.parquet : GeoParquet complet (recherche et fiches)
    - etablissements.pmtiles : tuiles vectorielles pour la carte
    """
    logger.info("Début de l'export statique...")

    gdf = normalize(gpd.read_parquet(input_path))
    logger.info(f"{len(gdf)} établissements à exporter.")

    output_dir.mkdir(parents=True, exist_ok=True)

    parquet_path = output_dir / "etablissements.parquet"
    gdf.to_parquet(parquet_path, index=False, compression="snappy")
    logger.info(f"GeoParquet exporté : {parquet_path}")

    pmtiles_path = output_dir / "etablissements.pmtiles"
    with tempfile.TemporaryDirectory() as tmp:
        geojsonseq_path = Path(tmp) / "etablissements.geojsonl"
        write_geojsonseq(gdf, geojsonseq_path)
        build_pmtiles(geojsonseq_path, pmtiles_path)
    logger.info(f"PMTiles exporté : {pmtiles_path}")
