// ============================================================
// EER RecyclePro — Analytics Billing Repository
// Proiezione locale dei dati Stripe per dashboard e grafici
// ATTENZIONE: Stripe è la fonte di verità. Questo layer è
// solo una cache/approssimazione per analytics.
// ============================================================

import { DBAdapter } from '../db/index';

// ============================================================
// Tipi
// ============================================================

export interface BillingSummary {
  active_subscribers: number;
  new_subscribers_this_month: number;
  churned_this_month: number;
  paid_invoices_this_month: number;
  failed_invoices_this_month: number;
  total_revenue_this_month: number;
  total_revenue_all_time: number;
  premium_users: number;
}

export interface MonthlyBillingSnapshot {
  month: string;
  active_subscribers: number;
  new_subscribers: number;
  churned: number;
  paid_invoices: number;
  failed_invoices: number;
  revenue: number;
}

// ============================================================
// Repository
// ============================================================

export class AnalyticsRepository {
  constructor(private db: DBAdapter) {}

  /**
   * Riepilogo billing corrente (aggregazioni indicizzate)
   * Usa le tabelle locali come proiezione, non come fonte di verità.
   */
  async getBillingSummary(): Promise<BillingSummary> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Utenti premium attivi (subscription attiva)
    const premiumResult = await this.db.query<{ count: number }>(
      'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND current_period_end > $2',
      ['active', now.toISOString()]
    );
    const premiumUsers = premiumResult[0]?.count || 0;

    // Abbonati attivi
    const activeResult = await this.db.query<{ count: number }>(
      'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1',
      ['active']
    );
    const activeSubscribers = activeResult[0]?.count || 0;

    // Nuovi abbonati questo mese
    const newSubResult = await this.db.query<{ count: number }>(
      'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND created_at >= $2 AND created_at <= $3',
      ['active', monthStart.toISOString(), monthEnd.toISOString()]
    );
    const newSubscribers = newSubResult[0]?.count || 0;

    // Churn questo mese
    const churnedResult = await this.db.query<{ count: number }>(
      'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND current_period_end >= $2 AND current_period_end <= $3',
      ['canceled', monthStart.toISOString(), monthEnd.toISOString()]
    );
    const churned = churnedResult[0]?.count || 0;

    // Fatture pagate questo mese
    const paidResult = await this.db.query<{ count: number; total: number }>(
      'SELECT COUNT(*)::int as count, COALESCE(SUM(amount_paid), 0) as total FROM invoices WHERE status = $1 AND paid_at >= $2 AND paid_at <= $3',
      ['paid', monthStart.toISOString(), monthEnd.toISOString()]
    );
    const paidInvoices = paidResult[0]?.count || 0;
    const revenueThisMonth = paidResult[0]?.total || 0;

    // Fatture fallite questo mese
    const failedResult = await this.db.query<{ count: number }>(
      'SELECT COUNT(*)::int as count FROM invoices WHERE status = $1 AND created_at >= $2 AND created_at <= $3',
      ['failed', monthStart.toISOString(), monthEnd.toISOString()]
    );
    const failedInvoices = failedResult[0]?.count || 0;

    // Revenue totale
    const totalRevenueResult = await this.db.query<{ total: number }>(
      'SELECT COALESCE(SUM(amount_paid), 0) as total FROM invoices WHERE status = $1',
      ['paid']
    );
    const totalRevenue = totalRevenueResult[0]?.total || 0;

    return {
      active_subscribers: activeSubscribers,
      new_subscribers_this_month: newSubscribers,
      churned_this_month: churned,
      paid_invoices_this_month: paidInvoices,
      failed_invoices_this_month: failedInvoices,
      total_revenue_this_month: revenueThisMonth,
      total_revenue_all_time: totalRevenue,
      premium_users: premiumUsers,
    };
  }

  /**
   * Snapshot mensile per grafici trend
   */
  async getMonthlySnapshots(months: number = 12): Promise<MonthlyBillingSnapshot[]> {
    const snapshots: MonthlyBillingSnapshot[] = [];

    for (let i = 0; i < months; i++) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
      const monthLabel = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      // Active subscribers (al mese)
      const active = await this.db.query<{ count: number }>(
        'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND current_period_end >= $2 AND current_period_end <= $3',
        ['active', monthStart.toISOString(), monthEnd.toISOString()]
      );

      // New subscribers
      const newSub = await this.db.query<{ count: number }>(
        'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND created_at >= $2 AND created_at <= $3',
        ['active', monthStart.toISOString(), monthEnd.toISOString()]
      );

      // Churned
      const churned = await this.db.query<{ count: number }>(
        'SELECT COUNT(*)::int as count FROM subscriptions WHERE status = $1 AND current_period_end >= $2 AND current_period_end <= $3',
        ['canceled', monthStart.toISOString(), monthEnd.toISOString()]
      );

      // Paid invoices
      const paid = await this.db.query<{ count: number; total: number }>(
        'SELECT COUNT(*)::int as count, COALESCE(SUM(amount_paid), 0) as total FROM invoices WHERE status = $1 AND paid_at >= $2 AND paid_at <= $3',
        ['paid', monthStart.toISOString(), monthEnd.toISOString()]
      );

      // Failed invoices
      const failed = await this.db.query<{ count: number }>(
        'SELECT COUNT(*)::int as count FROM invoices WHERE status = $1 AND created_at >= $2 AND created_at <= $3',
        ['failed', monthStart.toISOString(), monthEnd.toISOString()]
      );

      snapshots.push({
        month: monthLabel,
        active_subscribers: active[0]?.count || 0,
        new_subscribers: newSub[0]?.count || 0,
        churned: churned[0]?.count || 0,
        paid_invoices: paid[0]?.count || 0,
        failed_invoices: failed[0]?.count || 0,
        revenue: paid[0]?.total || 0,
      });
    }

    return snapshots;
  }

  /**
   * Top EER codes acquistati (per capire cosa vendi di più)
   */
  async getTopPurchasedEER(limit: number = 10): Promise<Array<{ eer_code_id: string; eer_codice: string; count: number; revenue: number }>> {
    return this.db.query(
      `SELECT eer_code_id, eer_codice, COUNT(*)::int as count, SUM(amount)::numeric as revenue
       FROM purchases
       WHERE status = 'completed'
       GROUP BY eer_code_id, eer_codice
       ORDER BY count DESC
       LIMIT $1`,
      [limit]
    );
  }

  /**
   * Utenti premium per periodo (trend)
   */
  async getPremiumUsersByPeriod(days: number = 30): Promise<Array<{ date: string; premium_count: number }>> {
    const result = await this.db.query(
      `SELECT DATE(created_at) as date, COUNT(DISTINCT user_id)::int as premium_count
       FROM subscriptions
       WHERE status = 'active'
         AND created_at >= NOW() - INTERVAL '${days} days'
       GROUP BY DATE(created_at)
       ORDER BY date`,
      []
    );
    return result as any;
  }
}
