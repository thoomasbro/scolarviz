import { useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { SchoolMap } from './components/Map';
import { SchoolCard } from './components/SchoolCard';
import { StatsChart } from './components/StatsChart';
import { SchoolType, type School } from './types';

// Mock data
const MOCK_SCHOOLS: School[] = [
  {
    id: '1',
    name: 'Lycée Louis Le Grand',
    type: SchoolType.LYCEE,
    sector: 'public',
    address: '123 Rue Saint-Jacques, 75005 Paris',
    lat: 48.8477,
    lng: 2.3442,
    stats: {
      ips: 145.2,
      reussiteExamen: 99.8,
      valeurAjoutee: 2.5,
      effectifs: 1800,
      personnel: 150
    }
  },
  {
    id: '2',
    name: 'Collège Henri IV',
    type: SchoolType.COLLEGE,
    sector: 'public',
    address: '23 Rue Clovis, 75005 Paris',
    lat: 48.8453,
    lng: 2.3488,
    stats: {
      ips: 142.5,
      reussiteExamen: 98.5,
      valeurAjoutee: 3.1,
      effectifs: 1200,
      personnel: 100
    }
  },
  {
    id: '3',
    name: 'Ecole Primaire Victor Hugo',
    type: SchoolType.PRIMAIRE,
    sector: 'public',
    address: '10 Rue Victor Hugo, 75005 Paris',
    lat: 48.8460,
    lng: 2.3450,
    stats: {
      ips: 110.0,
      reussiteExamen: 0, // Not applicable
      valeurAjoutee: 0,
      effectifs: 300,
      personnel: 20
    }
  }
];

function App() {
  const [selectedSchools, setSelectedSchools] = useState<School[]>([]);
  const [mapCenter] = useState<[number, number]>([48.8465, 2.3460]);
  const [mapZoom] = useState(15);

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
        <SchoolMap 
          center={mapCenter} 
          zoom={mapZoom} 
          schools={MOCK_SCHOOLS} 
          selectedSchools={selectedSchools} 
          onSelectSchool={handleToggleSelect}
          onBoundsChange={() => {}}
        />
      </div>
    </div>
  );
}

export default App;
