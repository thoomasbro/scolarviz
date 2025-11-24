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
    ```bash
    poetry run python src/etl/main.py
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
