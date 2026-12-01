// ============================================================
// server/stripe/payment.ts — PaymentIntent per singolo codice EER
// ============================================================

import Stripe from 'stripe';
import { getBillingCustomerByUserId, createBillingCustomer } from '../data-access/billing';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16' as any,
  typescript: true,
});

const EER_UNLOCK_PRICE = 999; // €9.99 in centesimi

// Crea un PaymentIntent per sbloccare un singolo codice EER
export async function createEERPaymentIntent(
  userId: string,
  eerCodeId: string
): Promise<{ paymentIntentId: string; clientSecret: string; price: number; currency: string }> {
  if (!isStripeConfigured()) {
    console.log(`[payment.ts] Stripe key non configurata. Uso mock PaymentIntent per user=${userId}, eer=${eerCodeId}`);
    return {
      paymentIntentId: `pi_mock_${Date.now()}`,
      clientSecret: `pi_mock_secret_${Date.now()}`,
      price: EER_UNLOCK_PRICE,
      currency: 'eur',
    };
  }

  // 1. Trova o crea il customer Stripe
  console.log(`[payment.ts] Creating payment intent for user=${userId}, eerCodeId=${eerCodeId}`);
  let billingCustomer = await getBillingCustomerByUserId(userId);

  if (!billingCustomer) {
    console.log(`[payment.ts] No existing billing customer, creating new Stripe customer...`);
    const customer = await stripe.customers.create({
      metadata: { userId },
    });
    billingCustomer = await createBillingCustomer(userId, customer.id);
    console.log(`[payment.ts] Created customer: ${customer.id}`);
  } else {
    console.log(`[payment.ts] Found existing billing customer: ${billingCustomer.stripe_customer_id}`);
  }

  // 2. Crea il PaymentIntent
  console.log(`[payment.ts] Creating PaymentIntent with amount=${EER_UNLOCK_PRICE}, currency=eur, customer=${billingCustomer.stripe_customer_id}`);
  const paymentIntent = await stripe.paymentIntents.create({
    amount: EER_UNLOCK_PRICE,
    currency: 'eur',
    customer: billingCustomer.stripe_customer_id,
    metadata: {
      userId,
      eerCodeId,
      productType: 'eer_unlock',
    },
    automatic_payment_methods: {
      enabled: true,
    },
  });

  return {
    paymentIntentId: paymentIntent.id,
    clientSecret: paymentIntent.client_secret!,
    price: EER_UNLOCK_PRICE,
    currency: 'eur',
  };
}

// Registra l'acquisto direttamente nel DB e traccia l'evento nell'audit log sicuro
export async function recordPurchaseInDb(
  userId: string,
  eerCodeId: string,
  amount: number = 9.99,
  ipAddress: string = '127.0.0.1'
): Promise<string> {
  const { getDbAsync } = await import('../db/index');
  const db = await getDbAsync();
  const purchaseId = `purch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const auditId = `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const timestamp = new Date().toISOString();

  // 1. Inserisce la transazione nella tabella 'purchases'
  await db.run(
    'INSERT INTO purchases (id, user_id, eer_id, amount, status) VALUES ($1, $2, $3, $4, $5)',
    [purchaseId, userId, eerCodeId, amount, 'completed']
  );

  // 2. Registra l'evento nell'audit log senza dati sensibili
  const auditDetails = JSON.stringify({
    event: 'PAYMENT_SUCCESS',
    purchase_id: purchaseId,
    eer_id: eerCodeId,
    amount: amount,
    currency: 'EUR',
    timestamp: timestamp,
  });

  await db.run(
    'INSERT INTO audit_log (id, action, user_id, ip_address, details) VALUES ($1, $2, $3, $4, $5)',
    [auditId, 'PAYMENT_COMPLETED', userId, ipAddress, auditDetails]
  );

  // 3. Log strutturato di sistema (senza dati sensibili)
  console.log(`[AUDIT LOG] 💳 Pagamento completato | Data/Ora: ${timestamp} | UserID: ${userId} | PaymentID: ${purchaseId} | Importo: €${amount} | Codice EER: ${eerCodeId}`);

  return purchaseId;
}

// Verifica che un PaymentIntent sia stato completato con successo
export async function verifyPaymentIntentSuccess(paymentIntentId: string): Promise<boolean> {
  if (paymentIntentId.startsWith('pi_mock_')) return true;
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
  return paymentIntent.status === 'succeeded';
}

export function isStripeConfigured(): boolean {
  return !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY !== '' && process.env.STRIPE_SECRET_KEY !== 'sk_test_mock');
}

export { stripe };
