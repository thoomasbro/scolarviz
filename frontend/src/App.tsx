import { useEffect, useState, useCallback, useMemo } from 'react';
import { SchoolMap } from './components/Map';
import { SchoolCard } from './components/SchoolCard';
import { StatsChart } from './components/StatsChart';
import { Search } from './components/Search';
import { buildSearchIndex, loadSchools } from './data';
import type { School } from './types';

function App() {
  const [schools, setSchools] = useState<School[] | null>(null);
  const [selectedSchools, setSelectedSchools] = useState<School[]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>([46.603354, 1.888334]); // Center of France
  const [mapZoom, setMapZoom] = useState(5);
  const [viewCenter, setViewCenter] = useState<[number, number]>(mapCenter);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSchools()
      .then(setSchools)
      .catch((err) => {
        console.error("Échec du chargement des données", err);
        setError("Impossible de charger les données des établissements.");
      });
  }, []);

  const schoolsById = useMemo(
    () => new Map((schools ?? []).map((s) => [s.id, s])),
    [schools],
  );
  const searchIndex = useMemo(() => (schools ? buildSearchIndex(schools) : null), [schools]);
  const selectedIds = useMemo(() => selectedSchools.map((s) => s.id), [selectedSchools]);

  const handleToggleSelect = useCallback((school: School) => {
    setSelectedSchools(prev => {
      const exists = prev.find(s => s.id === school.id);
      if (exists) {
        return prev.filter(s => s.id !== school.id);
      } else {
        if (prev.length >= 3) return prev; // Limit to 3 for comparison
        return [...prev, school];
      }
    });
  }, []);

  const handleMapSelect = useCallback((id: string) => {
    const school = schoolsById.get(id);
    if (school) handleToggleSelect(school);
  }, [schoolsById, handleToggleSelect]);

  const handleSearchSelect = (school: School) => {
    setMapCenter([school.lat, school.lng]);
    setMapZoom(13); // Zoom in close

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
            index={searchIndex}
            mapCenter={viewCenter}
            onSelectSchool={handleSearchSelect}
          />
        </div>

        {!schools && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] px-3 py-1.5 rounded-lg bg-white shadow text-sm text-slate-500">
            {error ?? "Chargement des données..."}
          </div>
        )}

        <SchoolMap
          center={mapCenter}
          zoom={mapZoom}
          selectedIds={selectedIds}
          onSelectSchool={handleMapSelect}
          onMove={setViewCenter}
        />
      </div>
    </div>
  );
}

export default App;