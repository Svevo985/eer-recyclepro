import { useState, useEffect } from 'react';
import {
  Lock, Unlock, AlertTriangle, Leaf, FileText, Truck, Building2,
  Phone, Mail, MapPin, Star, CreditCard, Check, X, Shield, Clock,
  Download
} from 'lucide-react';
import type { EERCode, DisposalCompany } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { exportCompaniesToCSV } from '../../utils/exportCSV';
import { isValidUrl } from '../../utils/sanitize';
import StripeCheckoutModal from '../stripe/StripeCheckoutModal';

// ============================================================
// EERDetail — Scheda completa (bloccata o sbloccata)
// ============================================================
// Integrato con AuthContext per pagamenti reali nel flusso demo

export default function EERDetail({
  eer,
  companies,
  unlocked,
  onBack,
}: {
  eer: EERCode;
  companies: DisposalCompany[];
  unlocked: boolean;
  onBack: () => void;
}) {
  const { user, completePurchase } = useAuth();
  const [isUnlocked, setIsUnlocked] = useState(unlocked);
  const [showPaywall, setShowPaywall] = useState(!unlocked && !user);
  const [paymentStep, setPaymentStep] = useState<'idle' | 'processing' | 'confirming' | 'done'>('idle');
  const [showStripeForm, setShowStripeForm] = useState(false);

  useEffect(() => {
    setIsUnlocked(unlocked);
  }, [unlocked]);

  // Data version badge logic
  const lastUpdated = '2025-06-15';
  const lastUpdatedDate = new Date(lastUpdated);
  const daysDiff = Math.floor((Date.now() - lastUpdatedDate.getTime()) / (1000 * 60 * 60 * 24));
  const isRecent = daysDiff < 180;

  const handleExportCSV = () => {
    exportCompaniesToCSV(companies, eer.codice);
  };

  const handlePayment = () => {
    // Apre immediatamente il modale UI senza chiamate di rete preventive
    setShowStripeForm(true);
  };

  const handlePaymentSuccess = () => {
    // 1. Sblocca immediatamente la UI locale in tempo reale
    setIsUnlocked(true);
    // 2. Registra il purchase nel context
    completePurchase({
      session_id: 'stripe_in_app_' + Date.now(),
      url: '',
      eer_code_id: eer.id,
      amount: 9.99,
    });
    setPaymentStep('done');
    setShowStripeForm(false);
  };

  const isBlurred = !isUnlocked;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <button
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-gray-500 hover:text-emerald-600 transition text-sm"
      >
        ← Torna ai risultati
      </button>

      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden mb-6">
        <div className="p-6 border-b bg-blue-500/10 dark:bg-blue-500/10 border-blue-500/20 dark:border-blue-400/20">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-3xl font-bold font-mono text-gray-900 dark:text-white">{eer.codice}</span>
                <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${
                  eer.pericoloso ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800' : 'bg-green-100 dark:bg-emerald-950/60 text-green-800 dark:text-emerald-300 border-green-300 dark:border-emerald-800'
                }`}>
                  {eer.pericoloso ? <AlertTriangle className="w-4 h-4" /> : <Leaf className="w-4 h-4" />}
                  {eer.pericoloso ? 'PERICOLOSO' : 'NON PERICOLOSO'}
                </span>
              </div>
              <h1 className="text-xl text-gray-900 dark:text-white font-bold">{eer.descrizione}</h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs bg-gray-100 dark:bg-gray-700/80 text-gray-700 dark:text-gray-200 px-3 py-1 rounded-full border border-gray-200 dark:border-gray-600">
                  📂 {eer.categoria}
                </span>
                {isRecent ? (
                  <span className="text-xs flex items-center gap-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-full font-medium">
                    <Check className="w-3 h-3" />
                    Dati verificati
                  </span>
                ) : (
                  <span className="text-xs flex items-center gap-1 bg-amber-100 dark:bg-gray-700 text-amber-700 dark:text-white px-2.5 py-1 rounded-full font-medium border dark:border-gray-600">
                    <Clock className="w-3 h-3" />
                    Dati {'>'} 6 mesi
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isUnlocked ? (
                <span className="flex items-center gap-1.5 px-4 py-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl font-medium text-sm">
                  <Unlock className="w-4 h-4" /> Accesso Completo
                </span>
              ) : (
                <span className="flex items-center gap-1.5 px-4 py-2 bg-amber-100 dark:bg-gray-700 text-amber-700 dark:text-white rounded-xl font-medium text-sm border dark:border-gray-600">
                  <Lock className="w-4 h-4" /> Premium — €9,99
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Corpo della scheda */}
        <div className="p-6">
          {/* Smaltimento */}
          <InfoSection
            icon={<Truck className="w-5 h-5 text-blue-600" />}
            title="Istruzioni di Smaltimento"
            content={eer.istruzioni_smaltimento}
            blurred={isBlurred}
          />

          {/* Normativa */}
          <InfoSection
            icon={<FileText className="w-5 h-5 text-purple-600" />}
            title="Normativa di Riferimento"
            content={eer.normativa_riferimento}
            blurred={isBlurred}
          />

          {/* Deposito temporaneo */}
          <InfoSection
            icon={<Clock className="w-5 h-5 text-orange-600" />}
            title="Note sul Deposito Temporaneo"
            content={eer.note_deposito_temporaneo}
            blurred={isBlurred}
          />

          {/* Costi */}
          <InfoSection
            icon={<CreditCard className="w-5 h-5 text-green-600" />}
            title="Costi Medi di Smaltimento"
            content={eer.costi_medio_smaltimento}
            blurred={isBlurred}
            highlight
          />

          {/* Aziende autorizzate */}
          <div className="mt-8">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Aziende Autorizzate Vicine ({companies.length})
            </h3>
            {companies.length > 0 && (
              <CompanyCard company={companies[0]} />
            )}
            {companies.length > 1 && (
              <div className={`mt-4 space-y-3 ${isBlurred ? 'opacity-30 blur-[2px] select-none pointer-events-none' : ''}`}>
                {companies.slice(1).map(c => (
                  <CompanyCard key={c.id} company={c} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Bar: Export CSV */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-4 mb-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">Azioni:</span>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-xl hover:bg-green-100 dark:hover:bg-green-900/50 transition text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Esporta CSV
          </button>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-gray-400 dark:text-gray-500">Ultimo aggiornamento:</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {lastUpdatedDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            {isRecent && (
              <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <Check className="w-3 h-3" />
                Recente
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Paywall Overlay */}
      {!isUnlocked && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-850 border-2 border-amber-200 dark:border-amber-600/40 rounded-2xl p-8 text-center">
          <Lock className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Sblocca la scheda completa</h3>
          <p className="text-gray-600 dark:text-gray-300 mb-6 max-w-md mx-auto">
            Accedi a tutte le informazioni su smaltimento, normative, deposito temporaneo 
            e aziende autorizzate per questo codice EER.
          </p>

          {!user ? (
            <div className="space-y-3">
              <a
                href="#login"
                onClick={(e) => { e.preventDefault(); setShowPaywall(true); }}
                className="inline-flex items-center gap-2 px-8 py-3 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition"
              >
                Accedi / Registrati per sbloccare
              </a>
            </div>
          ) : showStripeForm ? (
            <StripeCheckoutModal
              eerCodeId={eer.id}
              eerCodeNum={eer.codice}
              onClose={() => setShowStripeForm(false)}
              onSuccess={handlePaymentSuccess}
            />
          ) : (
            <button
              onClick={handlePayment}
              disabled={paymentStep !== 'idle'}
              className="inline-flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-semibold hover:from-emerald-700 hover:to-teal-700 transition shadow-lg disabled:opacity-50"
            >
              {paymentStep === 'processing' && (
                <span className="animate-spin inline-block mr-1">⏳</span>
              )}
              {paymentStep === 'done' && <Check className="w-5 h-5" />}
              <span>
                {paymentStep === 'idle' ? 'Sblocca per €9,99' : paymentStep === 'done' ? 'Pagamento completato! 🎉' : 'Creazione pagamento in corso...'}
              </span>
              {paymentStep === 'idle' && <CreditCard className="w-5 h-5" />}
            </button>
          )}

          <div className="mt-4 flex items-center justify-center gap-4 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> Pagamento sicuro</span>
            <span className="flex items-center gap-1"><Check className="w-3 h-3" /> Accesso immediato</span>
            <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> Scarica PDF</span>
          </div>
        </div>
      )}

      {/* Login Modal for paywall */}
      {showPaywall && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowPaywall(false)}>
          <div className="bg-white dark:bg-slate-800 dark:border dark:border-slate-700 rounded-2xl p-8 max-w-md w-full shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Accedi per sbloccare</h3>
              <button onClick={() => setShowPaywall(false)}><X className="w-5 h-5 text-gray-400 dark:text-gray-500" /></button>
            </div>
            <p className="text-gray-700 dark:text-gray-300 text-sm mb-6">
              Devi essere autenticato per acquistare l'accesso alla scheda completa del codice EER {eer.codice}.
            </p>
            <a href="/login" onClick={() => setShowPaywall(false)}
              className="block w-full text-center px-6 py-3 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition">
              Vai alla pagina di accesso
            </a>
            <a href="/register" onClick={() => setShowPaywall(false)}
              className="block w-full text-center px-6 py-3 mt-2 border-2 border-emerald-600 text-emerald-600 dark:text-emerald-400 dark:border-emerald-500 rounded-xl font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition">
              Crea un nuovo account
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoSection({
  icon,
  title,
  content,
  blurred,
  highlight = false,
}: {
  icon: React.ReactNode;
  title: string;
  content: string;
  blurred: boolean;
  highlight?: boolean;
}) {
  return (
    <div className={`mb-6 p-5 rounded-xl border ${highlight ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-400/30 dark:border-emerald-700/50' : 'bg-blue-400/15 dark:bg-slate-800/80 border-blue-400/20 dark:border-slate-700'}`}>
      <h4 className="font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
        {icon} {title}
      </h4>
      <p className={`text-gray-800 dark:text-gray-200 text-sm leading-relaxed ${blurred ? 'opacity-25 blur-[3px] select-none' : ''}`}>
        {content}
      </p>
      {blurred && (
        <div className="mt-3 flex items-center gap-1 text-amber-600 dark:text-white text-xs font-medium">
          <Lock className="w-3.5 h-3.5" /> Contenuto premium — Sblocca per accedere
        </div>
      )}
    </div>
  );
}

function CompanyCard({ company }: { company: DisposalCompany }) {
  // Sicurezza: valida l'URL prima di renderlo come link
  const safeWebsite = company.sito_web && isValidUrl(company.sito_web)
    ? company.sito_web
    : null;

  const provinceServite = Array.isArray(company?.province_servite)
    ? company.province_servite
    : typeof company?.province_servite === 'string'
      ? (company.province_servite as string).split(',').map(s => s.trim())
      : [company?.regione || 'Nazionale'];

  return (
    <div className="bg-blue-400/10 dark:bg-slate-800/80 border-blue-400/20 dark:border-slate-700 border rounded-xl p-4">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h4 className="font-bold text-gray-900 dark:text-white">{company?.nome_azienda || 'Impianto Autorizzato'}</h4>
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-700 dark:text-gray-300">
            {company?.regione && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {company.regione}</span>}
            <span className="flex items-center gap-1"><Star className="w-3 h-3 text-amber-400 fill-amber-400" /> {company?.rating || 4.8}</span>
            {company?.distanza_km && <span className="text-emerald-600 dark:text-emerald-400 font-medium">{company.distanza_km} km</span>}
          </div>
        </div>
        {company?.autorizzazione_albo && (
          <span className="text-xs bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 px-2 py-1 rounded-full font-mono">
            {company.autorizzazione_albo}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300">
        {company?.indirizzo && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {company.indirizzo}</span>}
        {company?.telefono && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {company.telefono}</span>}
        {company?.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {company.email}</span>}
        {safeWebsite && (
          <a
            href={safeWebsite}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            🌐 Sito web
          </a>
        )}
        {provinceServite.length > 0 && (
          <div className="flex flex-wrap gap-1 sm:col-span-2 mt-1">
            {provinceServite.map(p => (
              <span key={p} className="bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 rounded text-gray-700 dark:text-gray-200 font-medium">{p}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
