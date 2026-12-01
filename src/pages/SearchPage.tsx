import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ChevronDown } from 'lucide-react';
import SearchBar from '../components/search/SearchBar';
import EERCard from '../components/search/EERCard';
import EERDetail from '../components/search/EERDetail';
import SkeletonCard from '../components/search/SkeletonCard';
import { useRecentSearches } from '../hooks/useRecentSearches';
import { eerCodes } from '../data/mockData';
import type { EERCode, EERPreview, DisposalCompany } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [selectedEER, setSelectedEER] = useState<string | null>(null);
  const [filterPericoloso, setFilterPericoloso] = useState<'all' | 'yes' | 'no'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'code'>('relevance');
  const [searching, setSearching] = useState(false);
  const [allEERs, setAllEERs] = useState<EERCode[]>(eerCodes);

  const { checkUnlock } = useAuth();
  const { addSearch } = useRecentSearches();
  const { t } = useLanguage();

  // Carica i dati in tempo reale da PostgreSQL API
  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      try {
        const resEER = await fetch('/api/eer');
        const dataEER = await resEER.json();

        if (!cancelled && dataEER.success && Array.isArray(dataEER.data) && dataEER.data.length > 0) {
          setAllEERs(dataEER.data);
        }
      } catch {
        // Fallback su mockData se l'API non risponde
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setSearchParams({ q: query });
  }, [query, setSearchParams]);

  useEffect(() => {
    if (query.trim()) {
      setSearching(true);
      const timer = setTimeout(() => setSearching(false), 400);
      return () => clearTimeout(timer);
    }
  }, [query]);

  const [eerCompanies, setEerCompanies] = useState<DisposalCompany[]>([]);

  // Carica le sole aziende ed hub associati al codice EER selezionato
  useEffect(() => {
    if (!selectedEER) {
      setEerCompanies([]);
      return;
    }
    const targetEER = allEERs.find(e => e.id === selectedEER || e.codice === selectedEER);
    if (!targetEER) return;

    let cancelled = false;
    fetch(`/api/eer/${encodeURIComponent(targetEER.codice)}/companies`)
      .then(r => r.json())
      .then(data => {
        if (!cancelled && data.success && Array.isArray(data.data)) {
          setEerCompanies(data.data);
        }
      })
      .catch(() => {
        if (!cancelled) setEerCompanies([]);
      });

    return () => { cancelled = true; };
  }, [selectedEER, allEERs]);

  const results = useSearch(allEERs, query, filterPericoloso, sortBy);

  const selectedEERData = selectedEER
    ? {
        eer: allEERs.find(e => e.id === selectedEER || e.codice === selectedEER),
        companies: eerCompanies,
      }
    : null;

  if (selectedEER && selectedEERData && selectedEERData.eer) {
    const unlocked = checkUnlock(selectedEERData.eer.id);
    return (
      <div className="py-8 min-h-[85vh]">
        <EERDetail
          eer={selectedEERData.eer}
          companies={selectedEERData.companies}
          unlocked={unlocked}
          onBack={() => setSelectedEER(null)}
        />
      </div>
    );
  }

  return (
    <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8 min-h-[85vh]">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header di Ricerca */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            {query ? `Risultati per "${query}"` : t('search.title')}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('search.subtitle')}
          </p>
        </div>

        {/* SearchBar */}
        <SearchBar
          value={query}
          onChange={(v) => setQuery(v)}
          onSearch={() => {
            if (query.trim()) addSearch(query);
          }}
        />

        {/* Filtri & Ordinamento */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Filtri:</span>
            <button
              onClick={() => setFilterPericoloso('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                filterPericoloso === 'all'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              Tutti
            </button>
            <button
              onClick={() => setFilterPericoloso('yes')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                filterPericoloso === 'yes'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              ⚠️ Pericolosi
            </button>
            <button
              onClick={() => setFilterPericoloso('no')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                filterPericoloso === 'no'
                  ? 'bg-green-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              🌿 Non Pericolosi
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Ordinamento:</span>
            <SortDropdown sortBy={sortBy} setSortBy={setSortBy} />
          </div>
        </div>

        {/* Conteggio Risultati */}
        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
          {results.length} risultati trovati
        </div>

        {/* Lista Risultati */}
        {searching ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : results.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.map(eer => (
              <EERCard
                key={eer.id}
                eer={{ ...eer, unlocked: checkUnlock(eer.id) }}
                onView={() => setSelectedEER(eer.id)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <Search className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Nessun risultato</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
              Prova a cercare con un altro codice EER o parola chiave (es. "solvente", "plastica", "batterie").
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function useSearch(allEERs: EERCode[], query: string, filter: string, sortBy: string) {
  let results = allEERs.map(e => ({
    id: e.id,
    codice: e.codice,
    descrizione: e.descrizione,
    pericoloso: e.pericoloso,
    categoria: e.categoria,
    unlocked: false,
  })) as EERPreview[];

  if (query) {
    const q = query.toLowerCase();
    results = results.filter(e =>
      e.codice.toLowerCase().includes(q) ||
      e.descrizione.toLowerCase().includes(q) ||
      e.categoria.toLowerCase().includes(q)
    );
  }

  if (filter === 'yes') results = results.filter(r => r.pericoloso);
  if (filter === 'no') results = results.filter(r => !r.pericoloso);
  if (sortBy === 'code') results.sort((a, b) => a.codice.localeCompare(b.codice));

  return results;
}


function SortDropdown({ sortBy, setSortBy }: { sortBy: 'relevance' | 'code'; setSortBy: (v: 'relevance' | 'code') => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const label = sortBy === 'relevance' ? 'Rilevanza' : 'Codice';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 transition hover:border-emerald-500"
      >
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-20 py-1 min-w-[140px]">
          {([
            ['relevance', 'Rilevanza'],
            ['code', 'Codice'],
          ] as const).map(([val, lbl]) => (
            <button
              key={val}
              onClick={() => { setSortBy(val); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-xs font-medium transition ${
                sortBy === val
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-bold'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
