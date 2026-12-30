import { parquetReadObjects } from 'hyparquet';
import type { School, SchoolType } from './types';

const dataUrl = (file: string) =>
  new URL(`${import.meta.env.BASE_URL}data/${file}`, window.location.href).href;

export const PMTILES_URL = dataUrl('etablissements.pmtiles');
const PARQUET_URL = dataUrl('etablissements.parquet');

const STAT_COLUMNS = [
  'ips',
  'reussiteExamen',
  'valeurAjoutee',
  'effectifs',
  'personnel',
  'dnb_taux_reussite',
  'dnb_va_taux_reussite',
  'dnb_note_ecrit',
  'dnb_va_note_ecrit',
  'dnb_taux_acces',
  'dnb_part_presents',
] as const;

const BASE_COLUMNS = ['id', 'name', 'type', 'sector', 'address', 'city', 'lat', 'lng'] as const;

/** Charge le GeoParquet (sans la colonne géométrie WKB, lat/lng suffisent). */
export async function loadSchools(): Promise<School[]> {
  const response = await fetch(PARQUET_URL);
  if (!response.ok) {
    throw new Error(`Impossible de charger ${PARQUET_URL} (${response.status})`);
  }
  const file = await response.arrayBuffer();
  const rows = await parquetReadObjects({
    file,
    columns: [...BASE_COLUMNS, ...STAT_COLUMNS],
  });

  return rows.map((row) => ({
    id: row.id as string,
    name: row.name as string,
    type: row.type as SchoolType,
    sector: row.sector as string,
    address: row.address as string,
    city: row.city as string,
    lat: row.lat as number,
    lng: row.lng as number,
    stats: Object.fromEntries(
      STAT_COLUMNS.map((col) => [col, Number(row[col] ?? 0)]),
    ) as unknown as School['stats'],
  }));
}

export const normalizeText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export interface IndexedSchool {
  school: School;
  searchText: string;
}

export const buildSearchIndex = (schools: School[]): IndexedSchool[] =>
  schools.map((school) => ({
    school,
    searchText: normalizeText(`${school.name} ${school.city ?? ''}`),
  }));

/** Distance en km (haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface SearchResult extends School {
  distance: number;
}

/**
 * Recherche par préfixe de mots (insensible aux accents et à la casse) sur le nom
 * et la commune, triée par distance au centre de la carte.
 */
export function searchSchools(
  index: IndexedSchool[],
  query: string,
  center: [number, number],
  limit = 10,
): SearchResult[] {
  const tokens = normalizeText(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const patterns = tokens.map((t) => new RegExp(`(^|[^a-z0-9])${t}`));
  const [lat, lng] = center;

  return index
    .filter(({ searchText }) => patterns.every((p) => p.test(searchText)))
    .map(({ school }) => ({ ...school, distance: distanceKm(lat, lng, school.lat, school.lng) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
