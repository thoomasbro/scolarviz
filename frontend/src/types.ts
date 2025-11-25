export const SchoolType = {
  PRIMAIRE: 'PRIMAIRE',
  COLLEGE: 'COLLEGE',
  LYCEE: 'LYCEE'
} as const;

export type SchoolType = typeof SchoolType[keyof typeof SchoolType];

export type SchoolSector = 'public' | 'prive';

export interface SchoolStats {
  ips: number;
  reussiteExamen: number;
  valeurAjoutee: number;
  effectifs: number;
  personnel: number;
}

export interface School {
  id: string;
  name: string;
  type: SchoolType;
  sector: string;
  address: string;
  lat: number;
  lng: number;
  stats: SchoolStats;
}

export interface Cluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  expansionZoom?: number;
}

export type MapItem = School | Cluster;

export function isCluster(item: MapItem): item is Cluster {
  return (item as Cluster).count !== undefined;
}
