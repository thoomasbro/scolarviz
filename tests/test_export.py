import shutil

import geopandas as gpd
import pandas as pd
import pytest
from etl.export import export_static
from shapely.geometry import Point


@pytest.mark.skipif(shutil.which("tippecanoe") is None, reason="tippecanoe absent")
def test_export_static_produit_geoparquet_et_pmtiles(tmp_path):
    gdf = gpd.GeoDataFrame(
        {
            "uai": ["0750001A", "0750002B"],
            "nom": ["Collège A", "Lycée B"],
            "type_etablissement": ["COLLEGE", "LYCEE GENERAL"],
            "secteur": ["Public", "Privé"],
            "adresse": ["1 rue A", None],
            "code_postal": ["75001", "75002"],
            "commune": ["Paris", "Paris"],
            "latitude": [48.86, 48.87],
            "longitude": [2.34, 2.35],
            "ips": [110.5, None],
            "effectifs": [500, None],
            "etp_enseignants": [30.0, None],
            "taux_reussite_dnb": ["91,50%", None],
            "taux_reussite_bac": [None, 97.0],
            "dnb_va_taux_reussite": ["3", None],
            "bac_va_taux_reussite": [None, -2.0],
        },
        geometry=[Point(2.34, 48.86), Point(2.35, 48.87)],
        crs="EPSG:4326",
    )
    input_path = tmp_path / "etablissements.parquet"
    gdf.to_parquet(input_path)
    output_dir = tmp_path / "public"

    export_static(input_path, output_dir)

    assert (output_dir / "etablissements.pmtiles").read_bytes()[:7] == b"PMTiles"

    result = gpd.read_parquet(output_dir / "etablissements.parquet")
    assert result.crs.to_epsg() == 4326
    rows = pd.DataFrame(result.drop(columns="geometry")).set_index("id")
    assert rows.loc["0750001A", "type"] == "COLLEGE"
    assert rows.loc["0750001A", "reussiteExamen"] == 91.5
    assert rows.loc["0750001A", "valeurAjoutee"] == 3.0
    assert rows.loc["0750002B", "sector"] == "prive"
    assert rows.loc["0750002B", "reussiteExamen"] == 97.0
    assert rows.loc["0750002B", "ips"] == 0.0
