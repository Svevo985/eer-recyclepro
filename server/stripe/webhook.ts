// ============================================================
// server/stripe/webhook.ts — Stripe Webhook handler
// ============================================================

import { Request, Response } from 'express';
import Stripe from 'stripe';
import { randomBytes } from 'crypto';
import { getDbAsync } from '../db/index';
import * as billingRepo from '../data-access/billing';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16' as any,
  typescript: true,
});

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;

export function isStripeConfigured(): boolean {
  return !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY !== '');
}

export async function verifyStripeSignature(req: Request, res: Response): Promise<Stripe.Event> {
  const sig = req.headers['stripe-signature'];
  if (!sig) {
    res.status(400).json({ error: 'No Stripe signature found' });
    throw new Error('No stripe-signature header');
  }

  try {
    return stripe.webhooks.constructEventAsync(
      req.body,
      sig,
      WEBHOOK_SECRET
    );
  } catch (err: any) {
    res.status(400).json({ error: `Webhook Error: ${err.message}` });
    throw err;
  }
}

// Handler completo: verifica signature + dispatch eventi
export async function stripeWebhookHandler(req: Request, res: Response): Promise<void> {
  let event: Stripe.Event;

  try {
    event = await verifyStripeSignature(req, res);
  } catch {
    return; // Errore già inviato da verifyStripeSignature
  }

  // Dedup: ignora eventi già processati
  const db = await getDbAsync();
  const existing = await db.get('SELECT id FROM stripe_events WHERE stripe_event_id = $1', [event.id]);
  if (existing) {
    res.json({ received: true });
    return;
  }

  // Salva evento per dedup
  try {
    const { createHash } = await import('crypto');
    const payloadHash = createHash('sha256').update(JSON.stringify(event)).digest('hex');
    await db.run(
      'INSERT INTO stripe_events (id, stripe_event_id, type, processed_at, status, payload_hash) VALUES ($1, $2, $3, $4, $5, $6)',
      [require('uuid').v4(), event.id, event.type, new Date().toISOString(), 'processed', payloadHash]
    );
  } catch { /* non crashare se il salvataggio fallisce */ }

  // Dispatch per tipo
  switch (event.type) {
    case 'payment_intent.succeeded':
      await handlePaymentIntentSucceeded(event);
      break;
    case 'payment_intent.payment_failed':
      await handlePaymentIntentFailed(event);
      break;
    case 'invoice.payment_succeeded':
      await handleInvoicePaymentSucceeded(event);
      break;
    case 'customer.subscription.updated':
      await handleSubscriptionUpdated(event);
      break;
    case 'customer.subscription.deleted':
      await handleSubscriptionDeleted(event);
      break;
    default:
      console.log(`⚠️ Evento Stripe non gestito: ${event.type}`);
      break;
  }

  res.json({ received: true });
}

// ============================================================
// Handlers
// ============================================================

async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const pi = event.data.object as Stripe.PaymentIntent;

  console.log(`✅ PaymentIntent succeeded: ${pi.id}`);
  console.log(`   Customer: ${pi.customer}`, `Metadata:`, pi.metadata);

  const userId = pi.metadata?.userId as string;
  const eerId = pi.metadata?.eerCodeId as string;

  if (!userId || !eerId) {
    console.warn(`⚠️ PaymentIntent ${pi.id} missing metadata`);
    return;
  }

  const db = await getDbAsync();

  // Verifica se esiste già un purchase per questo user+eer (dedup)
  const existing = await db.get(
    'SELECT id FROM purchases WHERE user_id = $1 AND eer_id = $2',
    [userId, eerId]
  );

  if (!existing) {
    await db.run(
      'INSERT INTO purchases (id, user_id, eer_id, amount, status) VALUES ($1, $2, $3, $4, $5)',
      [
        randomBytes(16).toString('hex'),
        userId,
        eerId,
        pi.amount / 100,
        'completed',
      ]
    );
    console.log(`✅ Purchase registrato: user=${userId}, eer=${eerId}`);
  }

  // Crea un billing customer se non esiste
  if (pi.customer && typeof pi.customer === 'string') {
    const existingCustomer = await billingRepo.getBillingCustomerByStripeId(pi.customer);
    if (!existingCustomer) {
      await billingRepo.createBillingCustomer(userId, pi.customer);
    }
  }
}

async function handlePaymentIntentFailed(event: Stripe.Event) {
  const pi = event.data.object as Stripe.PaymentIntent;
  console.log(`❌ PaymentIntent failed: ${pi.id}`, pi.last_payment_error?.message);
}

async function handleInvoicePaymentSucceeded(event: Stripe.Event) {
  const invoice = event.data.object as Stripe.Invoice;
  console.log(`💰 Invoice paid: ${invoice.id}`, invoice.subscription);
}

async function handleSubscriptionUpdated(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  console.log(`🔄 Subscription updated: ${subscription.id}`, subscription.status);

  await billingRepo.updateSubscriptionStatus(
    subscription.id,
    subscription.status,
    {
      current_period_start: subscription.current_period_start
        ? new Date(subscription.current_period_start * 1000).toISOString()
        : null,
      current_period_end: subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000).toISOString()
        : null,
      cancel_at_period_end: subscription.cancel_at_period_end,
    }
  );
}

async function handleSubscriptionDeleted(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  console.log(`🗑️ Subscription deleted: ${subscription.id}`);

  await billingRepo.updateSubscriptionStatus(subscription.id, 'canceled', {
    canceled_at: new Date().toISOString(),
  });
}
