-- Initial schema for Scolarviz

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS etablissements (
    uai VARCHAR(10) PRIMARY KEY,
    nom VARCHAR(255),
    type_etablissement VARCHAR(50),
    secteur VARCHAR(20), -- public/prive
    adresse TEXT,
    code_postal VARCHAR(10),
    commune VARCHAR(100),
    departement VARCHAR(50),
    region VARCHAR(100),
    latitude FLOAT,
    longitude FLOAT,
    geom GEOMETRY(Point, 4326)
);

-- Add other tables for indicators here
