// ============================================================
// SkeletonCard — Skeleton placeholder per le EERCard
// ============================================================

export default function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-100 dark:border-gray-700 p-5 shadow-sm animate-pulse">
      {/* Badge skeleton */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <div className="w-8 h-4 rounded-full bg-gray-200 dark:bg-gray-700" />
          <div className="w-16 h-4 rounded-full bg-gray-200 dark:bg-gray-700" />
        </div>
        <div className="w-16 h-4 rounded-full bg-gray-200 dark:bg-gray-700" />
      </div>

      {/* Codice skeleton */}
      <div className="mb-2">
        <div className="w-28 h-7 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="w-24 h-4 rounded-full bg-gray-200 dark:bg-gray-700 mt-1 ml-auto" />
      </div>

      {/* Descrizione skeleton */}
      <div className="space-y-2">
        <div className="w-full h-3 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="w-3/4 h-3 rounded bg-gray-200 dark:bg-gray-700" />
      </div>

      {/* CTA skeleton */}
      <div className="mt-4 flex items-center gap-2">
        <div className="w-4 h-4 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="w-28 h-3 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="ml-auto w-12 h-4 rounded-full bg-gray-200 dark:bg-gray-700" />
      </div>
    </div>
  );
}
