// ============================================================
// EER RecyclePro — Billing Repository
// Data access layer per Stripe billing entities
// ============================================================

import { randomBytes } from 'crypto';
import { getDbAsync, DBAdapter } from '../db/index';

// ============================================================
// Billing entities
// ============================================================

export interface BillingCustomer {
  id: string;
  user_id: string;
  stripe_customer_id: string;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  stripe_subscription_id: string;
  stripe_price_id: string;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  trial_end: string | null;
  updated_at: string;
}

export interface Invoice {
  id: string;
  user_id: string;
  stripe_invoice_id: string;
  stripe_subscription_id: string;
  amount_paid: number;
  currency: string;
  status: string;
  billing_reason: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface StripeEvent {
  id: string;
  stripe_event_id: string;
  type: string;
  processed_at: string;
  status: string;
  payload_hash: string;
}

// ============================================================
// Repository functions
// ============================================================

// --- Billing Customers ---

export async function createBillingCustomer(userId: string, stripeCustomerId: string): Promise<string> {
  const id = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const db = await getDbAsync();
  await db.run(
    'INSERT INTO billing_customers (id, user_id, stripe_customer_id, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)',
    [id, userId, stripeCustomerId, now, now]
  );
  return id;
}

export async function getBillingCustomerByUserId(userId: string): Promise<BillingCustomer | null> {
  const db = await getDbAsync();
  const result = await db.get<BillingCustomer>(
    'SELECT * FROM billing_customers WHERE user_id = $1',
    [userId]
  );
  return result || null;
}

export async function getBillingCustomerByStripeId(stripeCustomerId: string): Promise<BillingCustomer | null> {
  const db = await getDbAsync();
  const result = await db.get<BillingCustomer>(
    'SELECT * FROM billing_customers WHERE stripe_customer_id = $1',
    [stripeCustomerId]
  );
  return result || null;
}

// --- Subscriptions ---

export async function createSubscription(
  userId: string,
  stripeSubscriptionId: string,
  stripePriceId: string
): Promise<string> {
  const id = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const db = await getDbAsync();
  await db.run(
    `INSERT INTO subscriptions (id, user_id, stripe_subscription_id, stripe_price_id, status, current_period_start, current_period_end, cancel_at_period_end, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, userId, stripeSubscriptionId, stripePriceId, 'incomplete', null, null, false, now]
  );
  return id;
}

export async function updateSubscriptionStatus(
  stripeSubscriptionId: string,
  status: string,
  extra: {
    current_period_start?: string | null;
    current_period_end?: string | null;
    cancel_at_period_end?: boolean;
    canceled_at?: string | null;
    trial_end?: string | null;
  } = {}
): Promise<void> {
  const fields: string[] = ['status = $1'];
  const values: any[] = [status];
  let idx = 2;

  if (extra.current_period_start !== undefined) {
    fields.push(`current_period_start = $${idx++}`);
    values.push(extra.current_period_start);
  }
  if (extra.current_period_end !== undefined) {
    fields.push(`current_period_end = $${idx++}`);
    values.push(extra.current_period_end);
  }
  if (extra.cancel_at_period_end !== undefined) {
    fields.push(`cancel_at_period_end = $${idx++}`);
    values.push(extra.cancel_at_period_end ? true : false);
  }
  if (extra.canceled_at !== undefined) {
    fields.push(`canceled_at = $${idx++}`);
    values.push(extra.canceled_at);
  }
  if (extra.trial_end !== undefined) {
    fields.push(`trial_end = $${idx++}`);
    values.push(extra.trial_end);
  }

  fields.push(`updated_at = $${idx}`);
  values.push(new Date().toISOString());

  const db = await getDbAsync();
  await db.run(
    `UPDATE subscriptions SET ${fields.join(', ')} WHERE stripe_subscription_id = $${idx + 1}`,
    [...values, stripeSubscriptionId]
  );
}

export async function getSubscriptionByUserId(userId: string): Promise<Subscription | null> {
  const db = await getDbAsync();
  const result = await db.get<Subscription>(
    'SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY current_period_end DESC LIMIT 1',
    [userId]
  );
  return result || null;
}

export async function getSubscriptionByStripeId(stripeSubscriptionId: string): Promise<Subscription | null> {
  const db = await getDbAsync();
  const result = await db.get<Subscription>(
    'SELECT * FROM subscriptions WHERE stripe_subscription_id = $1',
    [stripeSubscriptionId]
  );
  return result || null;
}

// --- Invoices ---

export async function createInvoice(
  userId: string,
  stripeInvoiceId: string,
  stripeSubscriptionId: string,
  amountPaid: number,
  currency: string,
  status: string,
  billingReason: string | null
): Promise<string> {
  const id = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const db = await getDbAsync();
  await db.run(
    `INSERT INTO invoices (id, user_id, stripe_invoice_id, stripe_subscription_id, amount_paid, currency, status, billing_reason, paid_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, userId, stripeInvoiceId, stripeSubscriptionId, amountPaid, currency, status, billingReason, status === 'paid' ? new Date().toISOString() : null, now]
  );
  return id;
}

export async function getInvoiceByStripeId(stripeInvoiceId: string): Promise<Invoice | null> {
  const db = await getDbAsync();
  const result = await db.get<Invoice>(
    'SELECT * FROM invoices WHERE stripe_invoice_id = $1',
    [stripeInvoiceId]
  );
  return result || null;
}

export async function getUserInvoices(userId: string): Promise<Invoice[]> {
  const db = await getDbAsync();
  return db.query<Invoice>(
    'SELECT * FROM invoices WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
}

// --- Stripe Events (dedup) ---

export async function upsertStripeEvent(stripeEventId: string, type: string, payload: any): Promise<void> {
  const { createHash } = await import('crypto');
  const payloadHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const now = new Date().toISOString();

  const db = await getDbAsync();
  const existing = await db.get('SELECT id FROM stripe_events WHERE stripe_event_id = $1', [stripeEventId]);
  if (existing) return; // Dedup

  await db.run(
    'INSERT INTO stripe_events (id, stripe_event_id, type, processed_at, status, payload_hash) VALUES ($1, $2, $3, $4, $5, $6)',
    [randomBytes(16).toString('hex'), stripeEventId, type, now, 'processed', payloadHash]
  );
}

export async function isStripeEventProcessed(stripeEventId: string): Promise<boolean> {
  const db = await getDbAsync();
  const existing = await db.get('SELECT id FROM stripe_events WHERE stripe_event_id = $1', [stripeEventId]);
  return !!existing;
}
