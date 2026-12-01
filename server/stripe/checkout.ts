// ============================================================
// EER RecyclePro — Stripe Checkout Session Creation
// ============================================================

import type { Request, Response } from 'express';
import Stripe from 'stripe';
import { getBillingCustomerByUserId } from '../data-access/billing.js';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_PRICE_ID = process.env.STRIPE_PRICE_ID || '';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

export function getStripeClient(): Stripe {
  if (!STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY non impostato');
  }
  return new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: '2025-06-30.beta.1' as any,
  });
}

/**
 * Crea una sessione di checkout Stripe per un abbonamento ricorrente.
 */
export async function createCheckoutSession(
  userId: string,
  email: string,
  successUrl: string,
  cancelUrl: string
): Promise<{ sessionId: string; url: string }> {
  console.log(`[checkout.ts] Creating checkout session for user=${userId}, email=${email}`);
  const stripe = getStripeClient();

  // Cerca o crea il customer Stripe
  let customerId: string;

  // Controlla se esiste già un billing_customer
  const existing = await getBillingCustomerByUserId(userId);

  if (existing) {
    customerId = existing.stripe_customer_id;
    console.log(`[checkout.ts] Found existing customer: ${customerId}`);

    // Crea un Checkout Session per lo stesso customer (subscription renewal)
    console.log(`[checkout.ts] Creating subscription session...`);
    const session = await stripe.checkout.sessions.create({
      customer: customerId as any,
      mode: 'subscription',
      subscription_data: {
        metadata: { user_id: userId },
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    console.log(`[checkout.ts] Subscription session created: ${session.id}, url=${session.url}`);
    return { sessionId: session.id, url: session.url };
  }

  // Crea nuovo customer + checkout
  console.log(`[checkout.ts] No existing customer, creating new Stripe customer...`);
  const customer = await stripe.customers.create({
    email,
    metadata: { user_id: userId },
  });
  console.log(`[checkout.ts] Created customer: ${customer.id}`);

  console.log(`[checkout.ts] Creating subscription session with price: ${STRIPE_PRICE_ID}`);
  const session = await stripe.checkout.sessions.create({
    customer: customer.id,
    mode: 'subscription',
    line_items: [
      {
        price: STRIPE_PRICE_ID,
        quantity: 1,
      },
    ],
    subscription_data: {
      metadata: { user_id: userId },
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  console.log(`[checkout.ts] Subscription session created: ${session.id}, url=${session.url}`);
  return { sessionId: session.id, url: session.url };
}

/**
 * Crea una sessione di checkout per pagamento unico (opzionale).
 */
export async function createOneTimeCheckoutSession(
  userId: string,
  email: string,
  amount: number,
  successUrl: string,
  cancelUrl: string
): Promise<{ sessionId: string; url: string }> {
  const stripe = getStripeClient();

  let customerId: string | undefined;
  const existing = await getBillingCustomerByUserId(userId);
  if (existing) {
    customerId = existing.stripe_customer_id;
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId as any,
    mode: 'payment',
    line_items: [
      {
        price_data: {
          currency: 'eur',
          product_data: {
            name: 'EER RecyclePro — Access',
          },
          unit_amount: Math.round(amount * 100),
        },
        quantity: 1,
      },
    ],
    metadata: { user_id: userId },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  return { sessionId: session.id, url: session.url };
}
