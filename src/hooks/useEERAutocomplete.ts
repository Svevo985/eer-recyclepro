import { useState, useMemo } from 'react';
import { eerCodes } from '../data/mockData';
import type { EERCode } from '../types';

// ============================================================
// useEERAutocomplete — Suggerimenti EER mentre digiti
// ============================================================

interface AutocompleteResult {
  items: EERCode[];
  query: string;
  showDropdown: boolean;
}

export function useEERAutocomplete(): AutocompleteResult & {
  setQuery: (q: string) => void;
  isFocused: boolean;
  setFocused: (f: boolean) => void;
} {
  const [query, setQuery] = useState('');
  const [isFocused, setFocused] = useState(false);

  const result = useMemo(() => {
    if (!query.trim() || !isFocused) {
      return { items: [], query, showDropdown: false };
    }

    const q = query.toLowerCase().trim();

    // Cerca in: codice, descrizione, categoria
    const matches = eerCodes.filter(eer =>
      eer.codice.toLowerCase().includes(q) ||
      eer.descrizione.toLowerCase().includes(q) ||
      eer.categoria.toLowerCase().includes(q)
    );

    // Limita a 6 risultati
    return { items: matches.slice(0, 6), query, showDropdown: isFocused && matches.length > 0 };
  }, [query, isFocused]);

  return {
    query,
    setQuery,
    isFocused,
    setFocused,
    items: result.items,
    showDropdown: result.showDropdown,
  };
}
