import { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, MapPin } from 'lucide-react';
import { SchoolType, type School } from '../types';

interface SearchProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any | null;
  mapCenter: [number, number];
  onSelectSchool: (school: School) => void;
}

interface SearchResult extends School {
  score: number;
  distance: number;
}

export function Search({ db, mapCenter, onSelectSchool }: SearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!db || query.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(() => {
      try {
        const [centerLat, centerLng] = mapCenter;

        // Use FTS5 for search and custom ST_Distance for ranking
        // FTS5 Prefix search: "query*"
        // We will try a simple prefix search first.
        const ftsQuery = `"${query}"*`;

        console.log("Searching for:", ftsQuery);

        // Use positional parameters (?) to avoid any named parameter issues
        const stmt = db.prepare(`
          SELECT 
            s.*,
            ST_Distance(s.lat, s.lng, ?, ?) as distance
          FROM schools s
          JOIN schools_fts fts ON s.id = fts.id
          WHERE schools_fts MATCH ?
          ORDER BY fts.rank, distance
          LIMIT 10
        `);

        stmt.bind([centerLat, centerLng, ftsQuery]);

        const candidates: SearchResult[] = [];

        while (stmt.step()) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const row = stmt.get({}) as any;

          candidates.push({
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
            },
            score: 0, // Not used anymore but kept for type compatibility
            distance: row['distance'] as number
          });
        }
        stmt.finalize();

        setResults(candidates);
        setIsOpen(true);

      } catch (err) {
        console.error("Search failed", err);
      }
    }, 300); // Debounce

    return () => clearTimeout(timer);
  }, [query, db, mapCenter]);

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md z-[1000]">
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
        <input
          type="text"
          className="w-full pl-10 pr-4 py-2 bg-white rounded-lg shadow-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
          placeholder="Rechercher un établissement ou une ville..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
        />
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-xl border border-slate-100 max-h-96 overflow-y-auto">
          {results.map((school) => (
            <button
              key={school.id}
              className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-50 last:border-0 transition-colors"
              onClick={() => {
                onSelectSchool(school);
                setIsOpen(false);
                setQuery(school.name);
              }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium text-slate-800">{school.name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3 w-3" />
                    {school.city} <span className="text-slate-300">•</span> {Math.round(school.distance)} km
                  </div>
                </div>
                <div className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {school.type}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
