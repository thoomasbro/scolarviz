import { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, MapPin } from 'lucide-react';
import type { School } from '../types';
import { searchSchools, type IndexedSchool, type SearchResult } from '../data';

interface SearchProps {
  index: IndexedSchool[] | null;
  mapCenter: [number, number];
  onSelectSchool: (school: School) => void;
}

export function Search({ index, mapCenter, onSelectSchool }: SearchProps) {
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
    const timer = setTimeout(() => {
      if (!index || query.length < 2) {
        setResults([]);
        return;
      }
      setResults(searchSchools(index, query, mapCenter));
    }, 300); // Debounce

    return () => clearTimeout(timer);
  }, [query, index, mapCenter]);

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
