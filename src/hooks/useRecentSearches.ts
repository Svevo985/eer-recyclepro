import { useState, useCallback } from 'react';

// ============================================================
// useRecentSearches — Hook per le ricerche recenti in localStorage
// ============================================================

const RECENT_SEARCHES_KEY = 'eer_recent_searches';
const MAX_SEARCHES = 8;

interface RecentSearchEntry {
  query: string;
  timestamp: number;
}

export function useRecentSearches() {
  const [searches, setSearches] = useState<RecentSearchEntry[]>(() => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Aggiungi una ricerca (se non è vuota e non è già in testa)
  const addSearch = useCallback((query: string) => {
    if (!query || !query.trim()) return;
    const trimmed = query.trim();

    setSearches(prev => {
      // Rimuovi duplicate (case insensitive)
      const filtered = prev.filter(
        s => s.query.toLowerCase() !== trimmed.toLowerCase()
      );
      // Aggiungi in testa
      const updated = [{ query: trimmed, timestamp: Date.now() }, ...filtered];
      // Mantieni solo gli ultimi MAX_SEARCHES
      return updated.slice(0, MAX_SEARCHES);
    });
  }, []);

  // Rimuovi una singola ricerca
  const removeSearch = useCallback((query: string) => {
    setSearches(prev => prev.filter(s => s.query !== query));
  }, []);

  // Svuota tutto
  const clearAll = useCallback(() => {
    setSearches([]);
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  }, []);

  // Conteggio ricerche salvate
  const count = searches.length;

  return { searches, addSearch, removeSearch, clearAll, count };
}
