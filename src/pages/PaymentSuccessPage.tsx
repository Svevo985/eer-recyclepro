// ============================================================
// PaymentSuccessPage — Conferma pagamento completato
// ============================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, ArrowRight, Package } from 'lucide-react';

export default function PaymentSuccessPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/me/purchases', { credentials: 'include' })
      .then(res => res.json())
      .then(data => { if (data.success) setPurchases(data.purchases); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white dark:from-gray-900 dark:to-gray-950 flex items-center justify-center p-4">
      <div className="max-w-lg w-full text-center">
        <div className="mb-8">
          <div className="w-20 h-20 mx-auto bg-emerald-100 dark:bg-emerald-900/50 rounded-full flex items-center justify-center mb-6">
            <CheckCircle className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white mb-3">Pagamento Completato!</h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg">Il tuo codice EER è stato sbloccato con successo.</p>
        </div>

        {!loading && purchases.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 mb-8 text-left">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Package className="w-4 h-4" /> Codici sbloccati
            </h3>
            <div className="space-y-3">
              {purchases.slice(0, 5).map((purchase) => (
                <div key={purchase.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                  <div>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{purchase.eer_codice}</span>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">{purchase.eer_descrizione}</p>
                  </div>
                  <span className="text-xs font-medium px-2 py-1 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 rounded-lg">
                    {purchase.status === 'completed' ? 'Sbloccato' : purchase.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/search" className="inline-flex items-center justify-center gap-2 px-8 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition">
            Vai alla Ricerca <ArrowRight className="w-5 h-5" />
          </Link>
          <Link to="/dashboard" className="inline-flex items-center justify-center gap-2 px-8 py-3 border-2 border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl font-bold hover:border-emerald-400 transition">
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
