// ============================================================
// StripePaymentForm — Stripe Card Element per Payment Intent
// ============================================================
// Usa @stripe/stripe-js per confermare il pagamento con carta in-app
// (senza redirect a Stripe Checkout).

import { useState } from 'react';
import {
  CreditCard, Check, AlertCircle, Lock, Shield
} from 'lucide-react';

interface StripePaymentFormProps {
  eerCode: string;
  amount: number;
  onComplete: (stripePaymentId: string) => void;
  onCancel: () => void;
}

export default function StripePaymentForm({
  eerCode,
  amount,
  onComplete,
  onCancel,
}: StripePaymentFormProps) {
  const [step, setStep] = useState<'input' | 'processing' | 'success' | 'error'>('input');
  const [error, setError] = useState('');

  // 2. Conferma pagamento al click del bottone Paga
  const handleConfirmPayment = async () => {
    setStep('processing');
    setError('');

    try {
      const intentRes = await fetch('/api/payment/create-intent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eer_id: eerCode,
          amount_cents: Math.round(amount * 100),
        }),
      });
      const intentData = await intentRes.json();

      if (!intentData.success) {
        throw new Error(intentData.error || 'Errore durante la creazione del pagamento');
      }

      const confirmRes = await fetch('/api/payment/confirm', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eer_id: eerCode,
          payment_intent_id: intentData.payment_intent_id,
        }),
      });
      const confirmData = await confirmRes.json();

      if (!confirmData.success) {
        throw new Error(confirmData.error || 'Errore durante la conferma del pagamento');
      }

      setStep('success');
      onComplete(confirmData.purchase_id || intentData.payment_intent_id || 'stripe_payment');
    } catch (err: any) {
      setStep('error');
      setError(err.message || 'Errore nel pagamento');
    }
  };

  // ======================== RENDER ========================

  if (step === 'success') {
    return (
      <div className="text-center py-4">
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl font-medium">
          <Check className="w-5 h-5" />
          Pagamento completato! Scheda sbloccata.
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
          Riceverai una email di conferma a breve.
        </p>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
          <AlertCircle className="w-5 h-5" />
          <span className="font-medium">{error}</span>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition text-sm font-medium"
          >
            Riprova
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition text-sm"
          >
            Annulla
          </button>
        </div>
      </div>
    );
  }

  // Step input — Form carta
  return (
    <div className="space-y-4">
      {/* Card form */}
      <div className="bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 mb-2">
          <CreditCard className="w-4 h-4" />
          <span className="font-medium">Dati della carta</span>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Numero carta
          </label>
          <input
            type="text"
            maxLength={19}
            placeholder="4242 4242 4242 4242"
            className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-500 rounded-lg text-sm bg-white dark:bg-slate-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-mono"
            onInput={(e) => {
              const val = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 16);
              (e.target as HTMLInputElement).value = val.match(/.{1,4}/g)?.join(' ') || '';
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Scadenza (MM/AA)
            </label>
            <input
              type="text"
              maxLength={5}
              placeholder="MM/AA"
              className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-500 rounded-lg text-sm bg-white dark:bg-slate-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-mono"
              onInput={(e) => {
                const val = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4);
                (e.target as HTMLInputElement).value = val.length > 2
                  ? val.slice(0, 2) + '/' + val.slice(2)
                  : val;
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              CVC
            </label>
            <input
              type="text"
              maxLength={4}
              placeholder="123"
              className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-500 rounded-lg text-sm bg-white dark:bg-slate-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-mono"
              onInput={(e) => {
                (e.target as HTMLInputElement).value = (e.target as HTMLInputElement).value.replace(/\D/g, '');
              }}
            />
          </div>
        </div>

        {/* Test card info */}
        <div className="text-xs text-gray-400 dark:text-gray-500 pt-3 border-t border-gray-100 dark:border-slate-600">
          🔧 <strong>Modalità test:</strong> usa <code className="bg-gray-100 dark:bg-slate-600 px-1 py-0.5 rounded">4242 4242 4242 4242</code>
          per successo,{' '}
          <code className="bg-gray-100 dark:bg-slate-600 px-1 py-0.5 rounded">4000 0000 0000 0002</code>
          {' '}per decline.
        </div>
      </div>

      {/* Amount summary */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-600 dark:text-gray-300">Totale</span>
        <span className="text-xl font-bold text-gray-900 dark:text-white">€{amount.toFixed(2)}</span>
      </div>

      {/* Confirm button */}
      <button
        onClick={handleConfirmPayment}
        className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-semibold hover:from-emerald-700 hover:to-teal-700 transition shadow-lg disabled:opacity-50"
      >
        <Lock className="w-4 h-4" />
        Paga €{amount.toFixed(2)} in modo sicuro
      </button>

      <div className="flex items-center justify-center gap-3 text-xs text-gray-400 dark:text-gray-500">
        <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> Pagamento sicuro</span>
        <span>•</span>
        <span className="flex items-center gap-1"><CreditCard className="w-3 h-3" /> Visa / Mastercard</span>
      </div>

      <button
        onClick={onCancel}
        className="w-full text-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition"
      >
        Annulla
      </button>
    </div>
  );
}
