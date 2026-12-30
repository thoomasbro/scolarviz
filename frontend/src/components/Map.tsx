import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap, NavigationControl, addProtocol, setWorkerUrl, type MapLayerMouseEvent } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PMTILES_URL } from '../data';
import { SchoolType } from '../types';

// Le worker MapLibre doit être émis comme fichier séparé par Vite
setWorkerUrl(maplibreWorkerUrl);

const protocol = new Protocol();
addProtocol('pmtiles', protocol.tile);

const BASEMAP_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
const SOURCE = 'etablissements';
const SOURCE_LAYER = 'etablissements';
const FONT = ['Montserrat Medium', 'Open Sans Regular', 'Noto Sans Regular'];

interface MapProps {
  center: [number, number];
  zoom: number;
  selectedIds: string[];
  onSelectSchool: (id: string) => void;
  onMove?: (center: [number, number]) => void;
}

type Filter = NonNullable<Parameters<MapLibreMap['setFilter']>[1]>;

const selectedFilter = (ids: string[]): Filter => [
  'all',
  ['!', ['has', 'point_count']],
  ['in', ['get', 'id'], ['literal', ids]],
];

export const SchoolMap: React.FC<MapProps> = ({ center, zoom, selectedIds, onSelectSchool, onMove }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectedIdsRef = useRef(selectedIds);
  const onSelectRef = useRef(onSelectSchool);
  const onMoveRef = useRef(onMove);

  useEffect(() => {
    onSelectRef.current = onSelectSchool;
    onMoveRef.current = onMove;
  }, [onSelectSchool, onMove]);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: BASEMAP_STYLE,
      center: [center[1], center[0]],
      zoom,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('load', () => {
      map.addSource(SOURCE, {
        type: 'vector',
        url: `pmtiles://${PMTILES_URL}`,
        attribution: 'Données : Ministère de l’Éducation nationale',
      });

      // Clusters générés par tippecanoe (attribut point_count)
      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: SOURCE,
        'source-layer': SOURCE_LAYER,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': 'rgba(51, 65, 85, 0.8)',
          'circle-radius': ['step', ['get', 'point_count'], 14, 50, 18, 500, 24],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: SOURCE,
        'source-layer': SOURCE_LAYER,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['to-string', ['get', 'point_count']],
          'text-font': FONT,
          'text-size': 12,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#ffffff' },
      });

      map.addLayer({
        id: 'schools',
        type: 'circle',
        source: SOURCE,
        'source-layer': SOURCE_LAYER,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'match',
            ['get', 'type'],
            SchoolType.PRIMAIRE, '#ca8a04',
            SchoolType.COLLEGE, '#2563eb',
            SchoolType.LYCEE, '#9333ea',
            '#64748b',
          ],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 3, 14, 7],
          'circle-opacity': 0.8,
          'circle-stroke-width': 1,
          'circle-stroke-color': '#ffffff',
        },
      });

      map.addLayer({
        id: 'schools-selected',
        type: 'circle',
        source: SOURCE,
        'source-layer': SOURCE_LAYER,
        filter: selectedFilter(selectedIdsRef.current),
        paint: {
          'circle-color': '#dc2626',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 14, 10],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
    });

    map.on('click', 'clusters', (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      map.easeTo({
        center: feature.geometry.coordinates as [number, number],
        zoom: map.getZoom() + 2,
      });
    });

    const handleSchoolClick = (e: MapLayerMouseEvent) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === 'string') onSelectRef.current(id);
    };
    map.on('click', 'schools', handleSchoolClick);

    for (const layer of ['clusters', 'schools']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }

    map.on('moveend', () => {
      const c = map.getCenter();
      onMoveRef.current?.([c.lat, c.lng]);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // La carte n'est créée qu'une fois ; center/zoom sont gérés par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.flyTo({ center: [center[1], center[0]], zoom });
  }, [center, zoom]);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
    const map = mapRef.current;
    if (map?.getLayer('schools-selected')) {
      map.setFilter('schools-selected', selectedFilter(selectedIds));
    }
  }, [selectedIds]);

  return <div ref={containerRef} className="w-full h-full" />;
};

