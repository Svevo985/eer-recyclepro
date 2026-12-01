import { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, Clock, X, Sparkles, AlertCircle } from 'lucide-react';
import { useRecentSearches } from '../../hooks/useRecentSearches';
import { useEERAutocomplete } from '../../hooks/useEERAutocomplete';
import type { EERCode } from '../../types';

// ============================================================
// SearchBar - Barra di ricerca con auto-complete e recenti
// ============================================================

export default function SearchBar({
  value,
  onChange,
  onSearch,
  className = '',
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSearch?: () => void;
  className?: string;
  placeholder?: string;
}) {
  const { searches, addSearch, clearAll, count } = useRecentSearches();
  const { setQuery: setAcQuery, items: acItems, showDropdown: showAC } = useEERAutocomplete();
  const [focused, setFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const showDropdown = focused && !showAC && searches.length > 0;

  const handleSubmit = () => {
    if (value.trim()) addSearch(value);
    onSearch?.();
  };

  const handleRecentClick = (query: string) => {
    onChange(query);
    setAcQuery(query);
    setShowSuggestions(false);
    setFocused(false);
    onSearch?.();
  };

  const handleACClick = (item: EERCode) => {
    onChange(item.codice);
    setAcQuery(item.codice);
    setShowSuggestions(false);
    setFocused(false);
    onSearch?.();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setAcQuery('');
  };

  // Click outside closes dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setAcQuery(e.target.value);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' && onSearch) onSearch(); }}
        onFocus={() => { setFocused(true); setShowSuggestions(true); }}
        onBlur={() => setTimeout(() => setFocused(false), 200)}
        placeholder={placeholder || "Cerca codice EER (es. 16 02 13*) o materiale (es. amianto)..."}
        className="w-full pl-12 pr-28 py-4 bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-2xl text-gray-800 dark:text-gray-100 text-lg
          placeholder:text-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20
          shadow-lg transition"
      />
      {value && (
        <button
          onClick={handleClear}
          className="absolute right-28 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 transition"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      {onSearch && (
        <button
          onClick={handleSubmit}
          className="absolute right-3 top-1/2 -translate-y-1/2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl
            hover:bg-emerald-700 transition font-medium text-sm"
        >
          Cerca
        </button>
      )}

      {/* Auto-complete dropdown */}
      {showAC && acItems.length > 0 && (
        <div ref={dropdownRef} className="absolute left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl z-10 overflow-hidden">
          <div className="px-4 py-2 flex items-center gap-1.5 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-850">
            <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
            <span className="text-xs text-gray-500 dark:text-gray-200">Suggerimenti codici EER</span>
            {acItems.length > 0 && (
              <span className="ml-auto text-xs text-gray-400 dark:text-gray-300">
                {acItems.length} risultato{acItems.length > 1 ? 'i' : ''}
              </span>
            )}
          </div>
          <div className="max-h-60 overflow-y-auto">
            {acItems.map(item => (
              <button
                key={item.id}
                onClick={() => handleACClick(item)}
                className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition border-b border-gray-100 dark:border-gray-700 last:border-0"
              >
                <span className={`w-5 h-5 flex items-center justify-center rounded flex-shrink-0 text-xs ${
                  item.pericoloso ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'
                }`}>
                  ⚠
                </span>
                <span className="font-mono font-bold text-gray-900 dark:text-white text-sm">
                  {item.codice}
                </span>
                <span className="text-gray-500 dark:text-gray-300 text-sm truncate">
                  {item.descrizione}
                </span>
                <span className="ml-auto text-xs text-gray-400 dark:text-gray-300 flex-shrink-0 bg-gray-100 dark:bg-gray-600 px-2 py-0.5 rounded">
                  {item.categoria}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Ricerche recenti dropdown */}
      {showSuggestions && showDropdown && !showAC && (
        <div ref={dropdownRef} className="absolute left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl z-10 overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-200 text-sm">
              <Clock className="w-4 h-4" />
              Ricerche recenti
              {count > 0 && (
                <span className="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                  {count}
                </span>
              )}
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); clearAll(); setShowSuggestions(false); setFocused(false); }}
              className="text-xs text-red-500 hover:text-red-400 dark:text-red-400 dark:hover:text-red-300 transition"
            >
              Svuota
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {searches.map(s => (
              <button
                key={s.query + s.timestamp}
                onClick={() => handleRecentClick(s.query)}
                className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                <Clock className="w-4 h-4 text-gray-400 dark:text-gray-300 flex-shrink-0" />
                <span className="text-gray-700 dark:text-white text-sm truncate">
                  {s.query}
                </span>
                <span className="ml-auto text-xs text-gray-400 dark:text-gray-300 flex-shrink-0">
                  {new Date(s.timestamp).toLocaleDateString('it-IT', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty state hint quando non ci sono recenti */}
      {focused && !showAC && searches.length === 0 && !showDropdown && (
        <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl z-10 overflow-hidden py-4 text-center">
          <div className="text-gray-400 dark:text-gray-300 text-sm">
            <AlertCircle className="w-4 h-4 inline mr-1" />
            Nessuna ricerca recente
          </div>
        </div>
      )}
    </div>
  );
}
