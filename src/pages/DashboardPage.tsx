import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { eerCodes, disposalCompanies } from '../data/mockData';
import AdminCRUD from '../components/admin/AdminCRUD';
import {
  User, CreditCard, Shield, Recycle, BarChart3, Clock, TrendingUp,
  Package, FileText, ArrowRight, Lock, Unlock
} from 'lucide-react';

// ============================================================
// DashboardPage - Area privata utente & Pannello Admin
// ============================================================

export default function DashboardPage() {
  const { user, purchases, activeRole } = useAuth();
  const location = useLocation();
  const [tab, setTab] = useState<'overview' | 'purchases' | 'profile' | 'admin'>('overview');

  const isUserAdmin = (user?.role || activeRole) === 'admin';

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'admin' && isUserAdmin) {
      setTab('admin');
    }
  }, [location.search, isUserAdmin]);

  if (!user) {
    return (
      <div className="min-h-[80vh] pt-28 pb-12 flex items-center justify-center">
        <div className="text-center">
          <Lock className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-700 mb-2">Accesso richiesto</h2>
          <a href="/login" className="text-emerald-600 font-semibold hover:underline">
            Accedi per vedere la dashboard
          </a>
        </div>
      </div>
    );
  }

  const purchasedEERs = purchases
    .filter(p => p.status === 'completed')
    .map(p => ({
      ...p,
      eer: eerCodes.find(e => e.id === p.eer_code_id),
    }))
    .filter((p: any) => p.eer);

  return (
    <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8 dark:bg-gray-900 dark:text-gray-100 min-h-[85vh]">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-8 mb-8 shadow-lg">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center text-2xl font-bold">
              {user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold">Benvenuto, {user.name || user.email}</h1>
              <p className="text-emerald-100 text-sm">
                Iscritto dal {new Date(user.created_at).toLocaleDateString('it-IT')}
              </p>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <DashStat icon={<Package />} value={purchasedEERs.length} label="Codici Acquistati" />
            <DashStat icon={<CreditCard />} value={`€${purchases.reduce((s, p) => s + p.amount, 0).toFixed(2)}`} label="Spesa Totale" />
            <DashStat icon={<FileText />} value={eerCodes.length} label="Codici Disponibili" />
            <DashStat icon={<Shield />} value="100%" label="Sicurezza" />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-200 dark:bg-gray-800 rounded-2xl p-1.5 border border-gray-300 dark:border-gray-700 shadow-inner">
          {[
            { id: 'overview' as const, label: 'Panoramica', icon: <BarChart3 className="w-4 h-4" /> },
            { id: 'purchases' as const, label: 'Acquisti', icon: <CreditCard className="w-4 h-4" /> },
            { id: 'profile' as const, label: 'Profilo', icon: <User className="w-4 h-4" /> },
            ...(isUserAdmin ? [{ id: 'admin' as const, label: 'Censimento Admin CRUD', icon: <Shield className="w-4 h-4 text-amber-500" /> }] : []),
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition flex-1 justify-center border ${
                tab === t.id ? 'bg-white dark:bg-gray-700 shadow-md border-gray-200 dark:border-gray-600 text-emerald-700 dark:text-emerald-400 font-bold' : 'bg-transparent border-transparent text-gray-600 hover:text-gray-800 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Quick Actions */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-600 shadow-lg p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2 pb-3 border-b-2 border-gray-100 dark:border-gray-700">
                <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> Azioni Rapide
              </h3>
              <div className="space-y-3">
                <a
                  href="/search"
                  className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-750 rounded-xl border-2 border-gray-200 dark:border-gray-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 hover:border-emerald-300 dark:hover:border-emerald-800 transition group"
                >
                  <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">🔍 Cerca Codici EER</span>
                  <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-emerald-600 dark:text-gray-500 dark:group-hover:text-emerald-400 transition" />
                </a>
                <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 border-2 border-gray-200 dark:border-gray-600 rounded-xl opacity-50">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">📊 Analisi Riciclo</span>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Prossimamente</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 border-2 border-gray-200 dark:border-gray-600 rounded-xl opacity-50">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">🏢 Trova Aziende</span>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Prossimamente</span>
                </div>
              </div>
            </div>

            {/* Recent Purchases */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-600 shadow-lg p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2 pb-3 border-b-2 border-gray-100 dark:border-gray-700">
                <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" /> Acquisti Recenti
              </h3>
              {purchasedEERs.length === 0 ? (
                <div className="text-center py-8">
                  <CreditCard className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">Nessun acquisto ancora</p>
                  <a href="/search" className="text-emerald-600 dark:text-emerald-400 text-sm font-bold mt-2 inline-block hover:underline">
                    Cerca codici EER →
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {purchasedEERs.slice(0, 5).map(p => (
                    <div key={p.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-750 border-2 border-gray-200 dark:border-gray-600 rounded-xl">
                      <div>
                        <span className="font-mono font-bold text-sm text-gray-900 dark:text-white">{p.eer?.codice}</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{p.eer?.descrizione.slice(0, 50)}...</p>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">€{p.amount.toFixed(2)}</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(p.data_acquisto).toLocaleDateString('it-IT')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'purchases' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-600 shadow-lg overflow-hidden">
            <div className="p-6 border-b-2 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-750">
              <h3 className="font-bold text-gray-900 dark:text-white">Storico Acquisti</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">{purchasedEERs.length} codice{purchasedEERs.length !== 1 ? 'i' : ''} acquistato{purchasedEERs.length !== 1 ? 'i' : 'ta'}</p>
            </div>

            {purchasedEERs.length === 0 ? (
              <div className="p-12 text-center">
                <Unlock className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400 font-medium">Non hai ancora acquistato codici EER</p>
              </div>
            ) : (
              <div className="divide-y-2 divide-gray-100 dark:divide-gray-700">
                {purchasedEERs.map(p => (
                  <div key={p.id} className="p-5 hover:bg-gray-50 dark:hover:bg-gray-750 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 ${
                          p.eer?.pericoloso ? 'bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400' : 'bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800 text-green-600 dark:text-green-400'
                        }`}>
                          <Recycle className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-mono font-bold text-gray-900 dark:text-white">{p.eer?.codice}</span>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{p.eer?.descrizione.slice(0, 60)}...</p>
                          <span className="text-xs text-gray-400 dark:text-gray-500">ID: {p.stripe_payment_id}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">€{p.amount.toFixed(2)}</span>
                        <div className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <Shield className="w-3 h-3" /> Completato
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {new Date(p.data_acquisto).toLocaleDateString('it-IT', {
                            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-600 shadow-lg p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4 pb-3 border-b-2 border-gray-200 dark:border-gray-700">Informazioni Personali</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nome</label>
                  <p className="font-bold text-lg text-gray-900 dark:text-white mt-1">{user.name || '—'}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Email</label>
                  <p className="font-bold text-gray-900 dark:text-white mt-1">{user.email}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Data Registrazione</label>
                  <p className="font-bold text-gray-900 dark:text-white mt-1">{new Date(user.created_at).toLocaleDateString('it-IT')}</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-600 shadow-lg p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4 pb-3 border-b-2 border-gray-200 dark:border-gray-700">Statistiche Account</h3>
              <div className="space-y-4">
                <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-750 rounded-lg">
                  <span className="text-sm font-semibold text-gray-600 dark:text-gray-400">Codici EER Acquistati</span>
                  <span className="font-bold text-gray-900 dark:text-white">{purchasedEERs.length}</span>
                </div>
                <div className="flex justify-between p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-800">
                  <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Spesa Totale</span>
                  <span className="font-bold text-xl text-emerald-600 dark:text-emerald-400">€{purchases.reduce((s, p) => s + p.amount, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-750 rounded-lg">
                  <span className="text-sm font-semibold text-gray-600 dark:text-gray-400">Codici Disponibili</span>
                  <span className="font-bold text-gray-900 dark:text-white">{eerCodes.length}</span>
                </div>
                <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-750 rounded-lg">
                  <span className="text-sm font-semibold text-gray-600 dark:text-gray-400">Copertura Regionale</span>
                  <span className="font-bold text-gray-900 dark:text-white">{new Set(disposalCompanies.map(c => c.regione)).size} regioni</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab Admin CRUD */}
        {tab === 'admin' && <AdminCRUD />}
      </div>
    </div>
  );
}

function DashStat({ icon, value, label }: { icon: React.ReactNode; value: string | number; label: string }) {
  return (
    <div className="bg-white/20 backdrop-blur rounded-xl p-3 text-center border border-white/10">
      <div className="flex justify-center mb-1 text-white">{icon}</div>
      <div className="text-xl font-bold text-white">{value}</div>
      <div className="text-xs text-white/80">{label}</div>
    </div>
  );
}
