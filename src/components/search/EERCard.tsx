// ============================================================
// EERCard — Card codice EER nella lista risultati
// ============================================================

import { Lock, Unlock, AlertTriangle } from 'lucide-react';

interface EERPreview {
  id: string;
  codice: string;
  descrizione: string;
  pericoloso: boolean;
  categoria: string;
  unlocked?: boolean;
}

export default function EERCard({ eer, onView }: { eer: EERPreview; onView: () => void }) {
  return (
    <div
      className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm hover:shadow-md transition cursor-pointer"
      onClick={onView}
    >
      {/* Header: codice + badge */}
      <div className="flex items-center justify-between mb-3">
        <span className="font-mono font-bold text-lg text-gray-900 dark:text-gray-100">{eer.codice}</span>
        <div className="flex items-center gap-2">
          {eer.unlocked ? (
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full flex items-center gap-1 font-medium">
              <Unlock className="w-3 h-3" />
              Sbloccato
            </span>
          ) : (
            <>
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full flex items-center gap-1 font-medium">
                <Lock className="w-3 h-3" />
                Premium
              </span>
              {eer.pericoloso && (
                <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full flex items-center gap-1 font-medium">
                  <AlertTriangle className="w-3 h-3" />
                  Pericoloso
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Descrizione */}
      <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2">
        {eer.descrizione}
      </p>

      {/* Categoria */}
      <span className="inline-block mt-3 text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 px-2 py-1 rounded-lg font-medium">
        {eer.categoria}
      </span>
    </div>
  );
}
