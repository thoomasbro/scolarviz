# Scolarviz

Application de visualisation des établissements scolaires français et de leurs indicateurs,
servie de manière 100 % statique sur GitHub Pages.

## Architecture

```
data.education.gouv.fr (Parquet)
        │  etl load
        ▼
data/raw/*.parquet                 ← données brutes
        │  etl transform
        ▼
data/etablissements.parquet        ← GeoParquet consolidé
        │  etl export (geopandas + tippecanoe)
        ▼
frontend/public/data/
  ├── etablissements.parquet       ← GeoParquet (recherche + fiches, lu avec hyparquet)
  └── etablissements.pmtiles       ← tuiles vectorielles (carte MapLibre, clusters tippecanoe)
        │  vite build
        ▼
frontend/dist  →  GitHub Pages
```

- `src/etl` : ETL Python (pandas / geopandas), sans base de données.
- `frontend` : application React + MapLibre GL + PMTiles + hyparquet.
- `.github/workflows/deploy.yml` : exécute l'ETL, construit le frontend et le déploie sur GitHub Pages.

## Prérequis

- Python 3.10+ et Poetry
- [tippecanoe](https://github.com/felt/tippecanoe) (`brew install tippecanoe` ou `apt install tippecanoe`)
- Node.js 20+

## Utilisation en local

1. **Dépendances**
    ```bash
    poetry install
    cd frontend && npm install
    ```

2. **ETL** (télécharge les données, consolide et génère GeoParquet + PMTiles)
    ```bash
    poetry run python -m etl.main                    # toutes les étapes
    poetry run python -m etl.main --step load        # téléchargement uniquement
    poetry run python -m etl.main --step transform   # consolidation uniquement
    poetry run python -m etl.main --step export      # GeoParquet + PMTiles uniquement
    ```
    Les répertoires peuvent être surchargés via `SCOLARVIZ_DATA_DIR` et `SCOLARVIZ_PUBLIC_DATA_DIR`.

3. **Frontend**
    ```bash
    cd frontend
    npm run dev       # serveur de développement
    npm run build     # build statique dans frontend/dist
    ```

## Déploiement sur GitHub Pages

Le workflow `Déploiement GitHub Pages` s'exécute à chaque push sur `main`, manuellement
(`workflow_dispatch`) et une fois par mois pour rafraîchir les données.

Configuration requise une seule fois : **Settings → Pages → Build and deployment → Source : GitHub Actions**.

Les fichiers générés (`data/`, `frontend/public/data/`) ne sont pas versionnés.

## Sources de données

- [Adresse et géolocalisation](https://www.data.gouv.fr/datasets/adresse-et-geolocalisation-des-etablissements-denseignement-des-premier-et-second-degres/)
- [Indicateurs de valeur ajoutée (Collèges)](https://www.data.gouv.fr/datasets/indicateurs-de-valeur-ajoutee-des-colleges/)
- [Indicateurs de valeur ajoutée (Lycées)](https://www.data.gouv.fr/datasets/indicateurs-de-valeur-ajoutee-des-lycees-denseignement-general-et-technologique-2/)
- [IPS Ecoles](https://www.data.gouv.fr/datasets/indices-de-position-sociale-dans-les-ecoles-a-partir-de-2022/)
- [IPS Collèges](https://www.data.gouv.fr/datasets/ips-colleges-a-partir-de-2023/)
- [IPS Lycées](https://www.data.gouv.fr/datasets/ips-lycees-a-partir-de-2023/)
- [Effectifs Ecoles](https://www.data.gouv.fr/datasets/effectifs-deleves-par-niveau-et-nombre-de-classes-par-ecole-date-dobservation-au-debut-du-mois-doctobre-chaque-annee/)
- [Effectifs Collèges](https://www.data.gouv.fr/datasets/effectifs-deleves-par-niveau-sexe-langues-vivantes-1-et-2-les-plus-frequentes-par-college-date-dobservation-au-debut-du-mois-doctobre-chaque-annee/)
- [Réussite au Bac](https://www.data.gouv.fr/datasets/reussite-au-baccalaureat-selon-lorigine-sociale/)
- [Résultats DNB](https://www.data.gouv.fr/datasets/resultats-detailles-au-dnb/)
- [Personnels Second Degré](https://www.data.gouv.fr/datasets/les-personnels-dans-les-etablissements-du-second-degre/)
