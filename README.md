# Scolarviz

Application to visualize French school data and indicators.

## Project Structure

- `src/etl`: ETL code to load data into PostgreSQL.
- `data`: Directory for raw data (if downloaded manually).
- `scripts`: Helper scripts and database initialization.

## Setup

1.  **Prerequisites**:
    - Python 3.9+
    - Poetry
    - Docker & Docker Compose

2.  **Install Dependencies**:
    ```bash
    poetry install
    ```

3.  **Environment Variables**:
    Create a `.env` file based on `.env.example`.

4.  **Start Database**:
    ```bash
    docker-compose up -d
    ```

5.  **Run ETL**:
    The ETL process is divided into two steps: `load` (extract & load raw data) and `transform` (consolidate data).
    
    **Run everything (default):**
    ```bash
    poetry run python -m etl.main
    ```

    **Run only Transformation:**
    > **Note:** Use this if you have already loaded the raw data and only want to update the consolidated `etablissements` table.
    ```bash
    poetry run python -m etl.main --step transform
    ```

    **Run only Load:**
    ```bash
    poetry run python -m etl.main --step load
    ```

## Data Sources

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
