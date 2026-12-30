import logging
from pathlib import Path

import geopandas as gpd
import pandas as pd

logger = logging.getLogger(__name__)


def get_latest_data(df, group_col, date_col):
    """
    Sorts by date and keeps the latest entry for each group.
    Tries to parse as datetime, falls back to string sorting.
    """
    if df.empty:
        return df

    # Work on a copy to avoid side effects
    df = df.copy()

    # Try to convert to datetime
    temp_dates = pd.to_datetime(df[date_col], errors="coerce")

    # If we have valid dates for everything, use them
    if temp_dates.notna().all():
        df["_sort_key"] = temp_dates
    else:
        # Fallback to string sorting
        df["_sort_key"] = df[date_col].astype(str)

    # Sort by the key
    df = df.sort_values("_sort_key", ascending=False)

    # Keep latest
    return df.drop_duplicates(subset=[group_col]).drop(columns=["_sort_key"])


def read_raw(raw_dir: Path, name: str, columns: dict[str, str]) -> pd.DataFrame:
    """Lit un jeu de données brut en ne gardant (et renommant) que `columns`."""
    df = pd.read_parquet(raw_dir / f"{name}.parquet", columns=list(columns))
    return df.rename(columns=columns)


def transform_data(raw_dir: Path, output_path: Path) -> Path:
    logger.info("Début de la transformation des données...")

    # 1. Données de base (géolocalisation)
    logger.info("Chargement de la géolocalisation...")
    etablissements = read_raw(
        raw_dir,
        "geolocalisation",
        {
            "numero_uai": "uai",
            "appellation_officielle": "nom",
            "adresse_uai": "adresse",
            "code_postal_uai": "code_postal",
            "libelle_commune": "commune",
            "libelle_departement": "departement",
            "libelle_region": "region",
            "libelle_academie": "academie",
            "secteur_public_prive_libe": "secteur",
            "nature_uai_libe": "type_etablissement",
            "latitude": "latitude",
            "longitude": "longitude",
        },
    )

    # 2. IPS
    logger.info("Traitement des IPS...")
    ips_cols = {"uai": "uai", "ips": "ips", "rentree_scolaire": "rentree_scolaire"}
    ips_ecoles = read_raw(raw_dir, "ips_ecoles", ips_cols)
    ips_colleges = read_raw(raw_dir, "ips_colleges", ips_cols)
    ips_lycees = read_raw(
        raw_dir,
        "ips_lycees",
        {"uai": "uai", "ips_voie_gt": "ips", "rentree_scolaire": "rentree_scolaire"},
    )

    ips_all = pd.concat([ips_ecoles, ips_colleges, ips_lycees])
    # Selon les sources, l'IPS est publié en texte ou en nombre
    ips_all["ips"] = pd.to_numeric(
        ips_all["ips"].astype("string").str.replace(",", "."), errors="coerce"
    )
    ips_latest = get_latest_data(ips_all, "uai", "rentree_scolaire")[["uai", "ips"]]

    etablissements = etablissements.merge(ips_latest, on="uai", how="left")

    # 3. Effectifs
    logger.info("Traitement des effectifs...")
    eff_ecoles = read_raw(
        raw_dir,
        "effectifs_ecoles",
        {
            "numero_ecole": "uai",
            "nombre_total_eleves": "effectifs",
            "rentree_scolaire": "rentree_scolaire",
        },
    )
    eff_colleges = read_raw(
        raw_dir,
        "effectifs_colleges",
        {
            "numero_college": "uai",
            "nombre_eleves_total": "effectifs",
            "rentree_scolaire": "rentree_scolaire",
        },
    )
    eff_lycees = read_raw(
        raw_dir,
        "effectifs_lycees",
        {
            "numero_lycee": "uai",
            "nombre_d_eleves": "effectifs",
            "rentree_scolaire": "rentree_scolaire",
        },
    )

    eff_all = pd.concat([eff_ecoles, eff_colleges, eff_lycees])
    eff_latest = get_latest_data(eff_all, "uai", "rentree_scolaire")[
        ["uai", "effectifs"]
    ]

    etablissements = etablissements.merge(eff_latest, on="uai", how="left")

    # 4. Résultats (DNB, BAC et IVAC)
    logger.info("Traitement des résultats...")

    dnb = read_raw(
        raw_dir,
        "dnb",
        {
            "numero_d_etablissement": "uai",
            "taux_de_reussite": "taux_reussite_dnb",
            "session": "session",
        },
    )
    dnb_latest = get_latest_data(dnb, "uai", "session")[["uai", "taux_reussite_dnb"]]

    # IVAC (indicateurs détaillés des collèges)
    iva_colleges = read_raw(
        raw_dir,
        "iva_colleges",
        {
            "uai": "uai",
            "session": "session",
            "taux_de_reussite_g": "dnb_taux_reussite",
            "va_du_taux_de_reussite_g": "dnb_va_taux_reussite",
            "note_a_l_ecrit_g": "dnb_note_ecrit",
            "va_de_la_note_g": "dnb_va_note_ecrit",
            "taux_d_acces_6eme_3eme": "dnb_taux_acces",
            "part_presents_3eme_ordinaire_total": "dnb_part_presents",
        },
    )
    iva_c_latest = get_latest_data(iva_colleges, "uai", "session").drop(
        columns=["session"]
    )

    # BAC (lycées)
    bac = read_raw(
        raw_dir,
        "iva_lycees",
        {
            "uai": "uai",
            "taux_reu_total": "taux_reussite_bac",
            "va_reu_total": "bac_va_taux_reussite",
            "annee": "annee",
        },
    )
    bac_latest = get_latest_data(bac, "uai", "annee")[
        ["uai", "taux_reussite_bac", "bac_va_taux_reussite"]
    ]

    etablissements = etablissements.merge(dnb_latest, on="uai", how="left")
    etablissements = etablissements.merge(iva_c_latest, on="uai", how="left")
    etablissements = etablissements.merge(bac_latest, on="uai", how="left")

    # 5. Personnels
    logger.info("Traitement des personnels...")
    p1 = read_raw(
        raw_dir,
        "personnels_1d",
        {
            "identifiant_de_l_etablissement": "uai",
            "etp_d_enseignants_hommes_et_femmes": "etp_enseignants",
            "annee_de_la_rentree_scolaire": "annee_de_la_rentree_scolaire",
        },
    )
    p2 = read_raw(
        raw_dir,
        "personnels_2d",
        {
            "uai": "uai",
            "etp_enseignants_hommes_et_femmes": "etp_enseignants",
            "annee_de_la_rentree_scolaire": "annee_de_la_rentree_scolaire",
        },
    )

    p_all = pd.concat([p1, p2])
    p_latest = get_latest_data(p_all, "uai", "annee_de_la_rentree_scolaire")[
        ["uai", "etp_enseignants"]
    ]

    etablissements = etablissements.merge(p_latest, on="uai", how="left")

    # 6. Enregistrement en GeoParquet
    etablissements = etablissements.dropna(subset=["latitude", "longitude"])
    gdf = gpd.GeoDataFrame(
        etablissements,
        geometry=gpd.points_from_xy(
            etablissements["longitude"], etablissements["latitude"]
        ),
        crs="EPSG:4326",
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    gdf.to_parquet(output_path, index=False)
    logger.info(f"Transformation terminée : {len(gdf)} établissements -> {output_path}")
    return output_path
