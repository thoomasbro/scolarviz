import { useEffect, useState, useCallback } from 'react';
import 'leaflet/dist/leaflet.css';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { SchoolMap } from './components/Map';
import { SchoolCard } from './components/SchoolCard';
import { StatsChart } from './components/StatsChart';
import { Search } from './components/Search';
import { SchoolType, type School, type MapItem, type Cluster } from './types';

function App() {
  const [mapItems, setMapItems] = useState<MapItem[]>([]);
  const [selectedSchools, setSelectedSchools] = useState<School[]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>([46.603354, 1.888334]); // Center of France
  const [mapZoom, setMapZoom] = useState(6);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [db, setDb] = useState<any | null>(null);

  useEffect(() => {
    const loadDb = async () => {
      try {
        const sqlite3 = await sqlite3InitModule({
          print: console.log,
          printErr: console.error,
          locateFile: (file: string) => `/${file}`,
        });

        const response = await fetch('/etablissements.sqlite');
        const buf = await response.arrayBuffer();

        // Create DB from buffer
        const p = sqlite3.wasm.allocFromTypedArray(buf);
        const database = new sqlite3.oo1.DB();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rc = sqlite3.capi.sqlite3_deserialize(
          (database as any).pointer, 'main', p, buf.byteLength, buf.byteLength,
          sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
        );

        if (rc) {
          console.error("Failed to deserialize DB", rc);
          return;
        }

        // Register ST_Distance function
        // sqlite-wasm uses createFunction instead of create_function
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        database.createFunction("ST_Distance", (_ptr: any, lat1: any, lng1: any, lat2: any, lng2: any) => {
          const R = 6371; // km
          const dLat = (lat2 - lat1) * Math.PI / 180;
          const dLng = (lng2 - lng1) * Math.PI / 180;
          const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          return R * c;
        });

        setDb(database);
        setLoading(false);
      } catch (err) {
        console.error("Failed to load DB", err);
        setLoading(false);
      }
    };
    loadDb();
  }, []);

  const handleBoundsChange = useCallback((bounds: { north: number, south: number, east: number, west: number, zoom: number }) => {
    if (!db) return;

    try {
      const zoom = bounds.zoom;
      const CLUSTER_THRESHOLD = 11; // Zoom level to switch from clusters to points

      if (zoom < CLUSTER_THRESHOLD) {
        // Grid Clustering Strategy
        // Calculate grid size based on zoom
        // At zoom 6, we want maybe 50km grid. At zoom 10, 2km grid.
        // Simple heuristic: 0.5 degrees at zoom 6, halving every zoom?
        // Let's try a fixed number of cells per viewport, e.g. 20x20
        const latSpan = bounds.north - bounds.south;
        const lngSpan = bounds.east - bounds.west;
        // Reduce grid density to avoid clutter when zoomed out
        const GRID_CELLS = 12;
        const stepLat = latSpan / GRID_CELLS;
        const stepLng = lngSpan / GRID_CELLS;

        const stmt = db.prepare(`
SELECT
count(*) as count,
  avg(lat) as lat,
  avg(lng) as lng,
  min(id) as id
          FROM schools
          WHERE lat BETWEEN $minLat AND $maxLat
            AND lng BETWEEN $minLng AND $maxLng
          GROUP BY
CAST((lat - $minLat) / $stepLat AS INTEGER),
  CAST((lng - $minLng) / $stepLng AS INTEGER)
    `);

        stmt.bind({
          $minLng: bounds.west,
          $maxLng: bounds.east,
          $minLat: bounds.south,
          $maxLat: bounds.north,
          $stepLat: stepLat,
          $stepLng: stepLng
        });

        const newClusters: Cluster[] = [];
        while (stmt.step()) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const row = stmt.get({}) as any;
          newClusters.push({
            id: `cluster-${row['id']}`,
            lat: row['lat'] as number,
            lng: row['lng'] as number,
            count: row['count'] as number,
            expansionZoom: zoom + 2 // Naive expansion zoom
          });
        }
        stmt.finalize();
        setMapItems(newClusters);

      } else {
        // Individual Points Strategy
        const stmt = db.prepare(`
SELECT *
  FROM schools
          WHERE lat BETWEEN $minLat AND $maxLat
            AND lng BETWEEN $minLng AND $maxLng
          LIMIT 2000 -- Safety limit
  `);

        stmt.bind({
          $minLng: bounds.west,
          $maxLng: bounds.east,
          $minLat: bounds.south,
          $maxLat: bounds.north
        });

        const newSchools: School[] = [];
        while (stmt.step()) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const row = stmt.get({}) as any;
          newSchools.push({
            id: row['id'] as string,
            name: row['name'] as string,
            type: row['type'] as SchoolType,
            sector: row['sector'] as string,
            address: row['address'] as string,
            city: row['city'] as string,
            lat: row['lat'] as number,
            lng: row['lng'] as number,
            stats: {
              ips: row['ips'] as number,
              reussiteExamen: row['reussiteExamen'] as number,
              valeurAjoutee: row['valeurAjoutee'] as number,
              effectifs: row['effectifs'] as number,
              personnel: row['personnel'] as number,
              dnb_taux_reussite: row['dnb_taux_reussite'] as number,
              dnb_va_taux_reussite: row['dnb_va_taux_reussite'] as number,
              dnb_note_ecrit: row['dnb_note_ecrit'] as number,
              dnb_va_note_ecrit: row['dnb_va_note_ecrit'] as number,
              dnb_taux_acces: row['dnb_taux_acces'] as number,
              dnb_part_presents: row['dnb_part_presents'] as number
            }
          });
        }
        stmt.finalize();
        setMapItems(newSchools);
      }
    } catch (err) {
      console.error("Query failed", err);
    }
  }, [db]);

  useEffect(() => {
    if (db) {
      // Initial query for France
      // eslint-disable-next-line
      handleBoundsChange({
        north: 51.5,
        south: 41.0,
        east: 10.0,
        west: -5.5,
        zoom: 6
      });
    }
  }, [db, handleBoundsChange]);

  const handleToggleSelect = (school: School) => {
    setSelectedSchools(prev => {
      const exists = prev.find(s => s.id === school.id);
      if (exists) {
        return prev.filter(s => s.id !== school.id);
      } else {
        if (prev.length >= 3) return prev; // Limit to 3 for comparison
        return [...prev, school];
      }
    });
  };

  const handleSearchSelect = (school: School) => {
    setMapCenter([school.lat, school.lng]);
    setMapZoom(14); // Zoom in close

    // Add to selection if not already selected
    setSelectedSchools(prev => {
      const exists = prev.find(s => s.id === school.id);
      if (exists) return prev;
      if (prev.length >= 3) return [school, ...prev.slice(0, 2)]; // Replace oldest if full
      return [...prev, school];
    });
  };

  return (
    <div className="flex h-screen w-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <div className="w-1/3 h-full flex flex-col p-4 gap-4 shadow-xl z-10 bg-white overflow-y-auto">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Scolarviz</h1>

        {/* Comparison Chart */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <h2 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wider">Comparaison</h2>
          {selectedSchools.length > 0 ? (
            <StatsChart schools={selectedSchools} />
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm italic">
              Sélectionnez des établissements sur la carte pour comparer
            </div>
          )}
        </div>

        {/* Selected Schools List */}
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Sélection ({selectedSchools.length}/3)</h2>
          {selectedSchools.map((school, idx) => (
            <SchoolCard
              key={school.id}
              school={school}
              selected={true}
              onToggleSelect={handleToggleSelect}
              colorIndex={idx}
            />
          ))}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 h-full relative">
        {/* Search Bar Overlay */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-md px-4">
          <Search
            db={db}
            mapCenter={mapCenter}
            onSelectSchool={handleSearchSelect}
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-full text-slate-500">
            Chargement des données...
          </div>
        ) : (
          <SchoolMap
            center={mapCenter}
            zoom={mapZoom}
            items={mapItems}
            selectedSchools={selectedSchools}
            onSelectSchool={handleToggleSelect}
            onBoundsChange={handleBoundsChange}
          />
        )}
      </div>
    </div>
  );
}

export default App;