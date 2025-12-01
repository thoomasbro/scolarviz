import logging

import geopandas as gpd
import pandas as pd
from sqlalchemy import text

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


def transform_data(engine):
    logger.info("Starting data transformation...")

    # 1. Load Base Data (Geolocalisation)
    logger.info("Loading geolocalisation...")
    # Read from PostGIS
    geo_df = gpd.read_postgis(
        "SELECT * FROM geolocalisation", engine, geom_col="geometry"
    )

    # Rename/Select columns
    etablissements = geo_df[
        [
            "numero_uai",
            "appellation_officielle",
            "adresse_uai",
            "code_postal_uai",
            "libelle_commune",
            "libelle_departement",
            "libelle_region",
            "libelle_academie",
            "secteur_public_prive_libe",
            "nature_uai_libe",
            "latitude",
            "longitude",
            "geometry",
        ]
    ].rename(
        columns={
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
        }
    )

    # 2. IPS
    logger.info("Processing IPS...")
    ips_ecoles = pd.read_sql(
        "SELECT uai, ips, rentree_scolaire FROM ips_ecoles", engine
    )
    ips_colleges = pd.read_sql(
        "SELECT uai, ips, rentree_scolaire FROM ips_colleges", engine
    )
    ips_lycees = pd.read_sql(
        "SELECT uai, ips_voie_gt as ips, rentree_scolaire FROM ips_lycees", engine
    )

    ips_all = pd.concat([ips_ecoles, ips_colleges, ips_lycees])
    ips_latest = get_latest_data(ips_all, "uai", "rentree_scolaire")[["uai", "ips"]]

    etablissements = etablissements.merge(ips_latest, on="uai", how="left")

    # 3. Effectifs
    logger.info("Processing Effectifs...")
    eff_ecoles = pd.read_sql(
        "SELECT numero_ecole as uai, nombre_total_eleves as effectifs, "
        "rentree_scolaire FROM effectifs_ecoles",
        engine,
    )
    eff_colleges = pd.read_sql(
        "SELECT numero_college as uai, nombre_eleves_total as effectifs, "
        "rentree_scolaire FROM effectifs_colleges",
        engine,
    )
    eff_lycees = pd.read_sql(
        "SELECT numero_lycee as uai, nombre_d_eleves as effectifs, "
        "rentree_scolaire FROM effectifs_lycees",
        engine,
    )

    eff_all = pd.concat([eff_ecoles, eff_colleges, eff_lycees])
    eff_latest = get_latest_data(eff_all, "uai", "rentree_scolaire")[
        ["uai", "effectifs"]
    ]

    etablissements = etablissements.merge(eff_latest, on="uai", how="left")

    # 4. Résultats (DNB & BAC & IVAC)
    logger.info("Processing Results...")

    # DNB (General success rate)
    dnb = pd.read_sql(
        "SELECT numero_d_etablissement as uai, taux_de_reussite as taux_reussite_dnb, "
        "session FROM dnb",
        engine,
    )
    dnb_latest = get_latest_data(dnb, "uai", "session")[["uai", "taux_reussite_dnb"]]

    # IVAC (Detailed College Indicators)
    iva_colleges = pd.read_sql(
        """
        SELECT 
            uai, 
            session,
            taux_de_reussite_g as dnb_taux_reussite,
            va_du_taux_de_reussite_g as dnb_va_taux_reussite,
            note_a_l_ecrit_g as dnb_note_ecrit,
            va_de_la_note_g as dnb_va_note_ecrit,
            taux_d_acces_6eme_3eme as dnb_taux_acces,
            part_presents_3eme_ordinaire_g as dnb_part_presents
        FROM iva_colleges
        """,
        engine,
    )
    iva_c_latest = get_latest_data(iva_colleges, "uai", "session").drop(
        columns=["session"]
    )

    # BAC (Lycees)
    bac = pd.read_sql(
        "SELECT uai, taux_reu_total as taux_reussite_bac, "
        "va_reu_total as bac_va_taux_reussite, annee FROM iva_lycees",
        engine,
    )
    bac_latest = get_latest_data(bac, "uai", "annee")[
        ["uai", "taux_reussite_bac", "bac_va_taux_reussite"]
    ]

    etablissements = etablissements.merge(dnb_latest, on="uai", how="left")
    etablissements = etablissements.merge(iva_c_latest, on="uai", how="left")
    etablissements = etablissements.merge(bac_latest, on="uai", how="left")

    # 5. Personnels
    logger.info("Processing Personnels...")
    p1 = pd.read_sql(
        "SELECT identifiant_de_l_etablissement as uai, "
        "etp_d_enseignants_hommes_et_femmes as etp_enseignants, "
        "annee_de_la_rentree_scolaire FROM personnels_1d",
        engine,
    )
    p2 = pd.read_sql(
        "SELECT identifiant_de_l_etablissement as uai, "
        "etp_enseignants_hommes_et_femmes as etp_enseignants, "
        "annee_de_la_rentree_scolaire FROM personnels_2d",
        engine,
    )

    p_all = pd.concat([p1, p2])
    p_latest = get_latest_data(p_all, "uai", "annee_de_la_rentree_scolaire")[
        ["uai", "etp_enseignants"]
    ]

    etablissements = etablissements.merge(p_latest, on="uai", how="left")

    # 6. Save
    logger.info("Saving consolidated table 'etablissements'...")
    # Drop table if exists to ensure clean write
    with engine.connect() as conn:
        conn.execute(text("DROP TABLE IF EXISTS etablissements CASCADE;"))
        conn.commit()

    etablissements.to_postgis(
        "etablissements", engine, if_exists="replace", index=False
    )
    logger.info("Transformation complete.")
