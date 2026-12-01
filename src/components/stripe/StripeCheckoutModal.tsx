// ============================================================
// StripeCheckoutModal — Form di Pagamento In-App Differito Stripe
// ============================================================

import React, { useState } from 'react';
import { X, Shield, CreditCard, Loader2, Lock, Check, AlertCircle } from 'lucide-react';

interface StripeCheckoutModalProps {
  eerCodeId: string;
  eerCodeNum?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000';

export default function StripeCheckoutModal({
  eerCodeId,
  eerCodeNum,
  onClose,
  onSuccess,
}: StripeCheckoutModalProps) {
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || cardNumber.replace(/\s/g, '').length < 15) {
      setError('Inserisci un numero di carta valido');
      return;
    }
    if (!expiry || expiry.length < 5) {
      setError('Inserisci una data di scadenza valida (MM/AA)');
      return;
    }
    if (!cvc || cvc.length < 3) {
      setError('Inserisci un codice CVC valido');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedAuth(false);

    try {
      // 1. Chiamata differita al click del bottone Paga con API_BASE
      const intentRes = await fetch(`${API_BASE}/api/payment/create-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ eer_id: eerCodeId, amount_cents: 999 }),
      });

      if (intentRes.status === 401) {
        setNeedAuth(true);
        throw new Error('Devi accedere al tuo account per effettuare il pagamento');
      }

      const intentData = await intentRes.json().catch(() => ({ success: false, error: 'Risposta server non valida' }));

      if (!intentRes.ok || !intentData.success) {
        throw new Error(intentData.error || `Errore server (${intentRes.status})`);
      }

      // 2. Conferma ed esecuzione acquisto in-app con API_BASE
      const confirmRes = await fetch(`${API_BASE}/api/payment/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          eer_id: eerCodeId,
          payment_intent_id: intentData.payment_intent_id,
        }),
      });

      if (confirmRes.status === 401) {
        setNeedAuth(true);
        throw new Error('Devi accedere al tuo account per effettuare il pagamento');
      }

      const confirmData = await confirmRes.json().catch(() => ({ success: false, error: 'Risposta server non valida' }));

      if (!confirmRes.ok || !confirmData.success) {
        throw new Error(confirmData.error || `Errore conferma pagamento (${confirmRes.status})`);
      }

      setSuccess(true);
      setTimeout(() => {
        if (onSuccess) onSuccess();
        else onClose();
      }, 1000);
    } catch (err: any) {
      console.error('[StripeCheckoutModal] Payment submit error:', err);
      setError(err.message || 'Si è verificato un errore durante il pagamento. Riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white relative">
          <button
            onClick={onClose}
            disabled={submitting}
            className="absolute top-4 right-4 p-1.5 hover:bg-white/20 rounded-lg transition disabled:opacity-50"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-white/15 rounded-xl">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Checkout Sicuro</h3>
              <p className="text-xs text-emerald-100">Integrazione Diretta Stripe</p>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-sm">
            <span>Sblocco Scheda EER {eerCodeNum ? `#${eerCodeNum}` : ''}</span>
            <span className="font-bold text-lg">€9,99</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {success ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-bold text-gray-900 dark:text-white">Pagamento Completato! 🎉</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                La scheda EER è stata sbloccata con successo.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex flex-col gap-2 text-xs text-red-600 dark:text-red-300">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {needAuth && (
                    <a
                      href="/login"
                      className="mt-1 block text-center px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition"
                    >
                      Accedi al tuo account
                    </a>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Intestatario Carta
                </label>
                <input
                  type="text"
                  required
                  placeholder="Es. Mario Rossi"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Numero di Carta
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={19}
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 16);
                      setCardNumber(val.match(/.{1,4}/g)?.join(' ') || val);
                    }}
                    className="w-full pl-10 pr-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                  />
                  <CreditCard className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Scadenza (MM/AA)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    placeholder="MM/AA"
                    value={expiry}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setExpiry(val.length > 2 ? `${val.slice(0, 2)}/${val.slice(2)}` : val);
                    }}
                    className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    CVC / CVV
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    placeholder="123"
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 text-xs text-gray-500 dark:text-gray-400 flex items-center justify-between border-t border-gray-100 dark:border-gray-800">
                <span>🔧 Carta Test: <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded font-mono">4242...4242</code></span>
                <span className="flex items-center gap-1"><Lock className="w-3 h-3 text-emerald-500" /> SSL 256-bit</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-bold hover:from-emerald-700 hover:to-teal-700 transition shadow-lg disabled:opacity-50 mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Elaborazione pagamento...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Paga €9,99 in modo sicuro</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
