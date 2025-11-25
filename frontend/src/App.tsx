import { useEffect, useState, useCallback } from 'react';
import 'leaflet/dist/leaflet.css';
import initSqlJs, { type Database } from 'sql.js';
import { SchoolMap } from './components/Map';
import { SchoolCard } from './components/SchoolCard';
import { StatsChart } from './components/StatsChart';
import { SchoolType, type School } from './types';

function App() {
  const [schools, setSchools] = useState<School[]>([]);
  const [selectedSchools, setSelectedSchools] = useState<School[]>([]);
  const [mapCenter] = useState<[number, number]>([46.603354, 1.888334]); // Center of France
  const [mapZoom] = useState(6);
  const [loading, setLoading] = useState(true);
  const [db, setDb] = useState<Database | null>(null);

  useEffect(() => {
    const loadDb = async () => {
      try {
        const SQL = await initSqlJs({
          locateFile: (file: string) => `/${file}`
        });
        const response = await fetch('/etablissements.sqlite');
        const buf = await response.arrayBuffer();
        const database = new SQL.Database(new Uint8Array(buf));
        setDb(database);
        setLoading(false);
      } catch (err) {
        console.error("Failed to load DB", err);
        setLoading(false);
      }
    };
    loadDb();
  }, []);

  const handleBoundsChange = useCallback((bounds: { north: number, south: number, east: number, west: number }) => {
    if (!db) return;

    try {
      // Query schools within bounds using standard indexes
      // We limit to 500 to avoid rendering too many markers
      const stmt = db.prepare(`
        SELECT * 
        FROM schools
        WHERE lat BETWEEN $minLat AND $maxLat
          AND lng BETWEEN $minLng AND $maxLng
        LIMIT 500
      `);

      stmt.bind({
        $minLng: bounds.west,
        $maxLng: bounds.east,
        $minLat: bounds.south,
        $maxLat: bounds.north
      });

      const newSchools: School[] = [];
      while (stmt.step()) {
        const row = stmt.getAsObject();
        newSchools.push({
          id: row['id'] as string,
          name: row['name'] as string,
          type: row['type'] as SchoolType,
          sector: row['sector'] as string,
          address: row['address'] as string,
          lat: row['lat'] as number,
          lng: row['lng'] as number,
          stats: {
            ips: row['ips'] as number,
            reussiteExamen: row['reussiteExamen'] as number,
            valeurAjoutee: row['valeurAjoutee'] as number,
            effectifs: row['effectifs'] as number,
            personnel: row['personnel'] as number
          }
        });
      }
      stmt.free();
      setSchools(newSchools);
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
        west: -5.5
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
        {loading ? (
          <div className="flex items-center justify-center h-full text-slate-500">
            Chargement des données...
          </div>
        ) : (
          <SchoolMap 
            center={mapCenter} 
            zoom={mapZoom} 
            schools={schools}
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