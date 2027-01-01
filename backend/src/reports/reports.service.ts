import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class ReportsService {
  constructor(private supabase: SupabaseService) {}

  async getDashboardSummary(orgId: string) {
    const client = this.supabase.getClient();
    const today = new Date().toISOString().split('T')[0];

    // Today orders & revenue
    const { data: todayOrders, error: orderErr } = await client
      .from('orders')
      .select('total_amount, status')
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`)
      .eq('organization_id', orgId);
    if (orderErr) throw orderErr;

    const paidOrders = (todayOrders || []).filter(o => o.status === 'paid');
    const todayRevenue = paidOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);

    // Low stock: fetch all, filter where current_stock <= min_stock
    const { data: allIngredients, error: ingErr } = await client
      .from('ingredients')
      .select('id, name, current_stock, min_stock, unit')
      .eq('organization_id', orgId);
    if (ingErr) throw ingErr;
    const lowStock = (allIngredients || []).filter(
      i => Number(i.current_stock) <= Number(i.min_stock),
    );

    // Expiring batches in next 7 days (only non-empty batches)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const { data: expiringBatches, error: batchErr } = await client
      .from('ingredient_batches')
      .select('id, batch_number, expiry_date, quantity, ingredients(name)')
      .lte('expiry_date', nextWeek.toISOString().split('T')[0])
      .gte('expiry_date', today)
      .gt('quantity', 0)
      .eq('organization_id', orgId)
      .order('expiry_date', { ascending: true });
    if (batchErr) throw batchErr;

    return {
      today: {
        totalOrders: (todayOrders || []).length,
        paidOrders: paidOrders.length,
        revenue: todayRevenue,
      },
      alerts: {
        lowStock,
        expiringBatches: expiringBatches || [],
      },
    };
  }

  async getRevenueReport(orgId: string, startDate: string, endDate: string) {
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .select('*, order_items(*, products(name))')
      .gte('created_at', `${startDate}T00:00:00`)
      .lte('created_at', `${endDate}T23:59:59`)
      .eq('status', 'paid')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true });
    if (error) throw error;

    const totalRevenue = (data || []).reduce((sum, o) => sum + Number(o.total_amount), 0);
    return { startDate, endDate, totalRevenue, orderCount: (data || []).length, orders: data };
  }

  async getTopProducts(orgId: string, startDate: string, endDate: string) {
    // Application-side aggregation (MVP). Move to Supabase RPC for scale.
    const { data, error } = await this.supabase.getClient()
      .from('order_items')
      .select('quantity, subtotal, products(id, name, sku), orders!inner(created_at, status, organization_id)')
      .eq('orders.status', 'paid')
      .eq('orders.organization_id', orgId)
      .gte('orders.created_at', `${startDate}T00:00:00`)
      .lte('orders.created_at', `${endDate}T23:59:59`);
    if (error) throw error;

    const statsMap: Record<string, { id: string; name: string; sku: string; qty: number; revenue: number }> = {};
    let totalRevenue = 0;
    (data || []).forEach((item: any) => {
      const p = item.products;
      if (!p) return;
      if (!statsMap[p.id]) statsMap[p.id] = { id: p.id, name: p.name, sku: p.sku, qty: 0, revenue: 0 };
      statsMap[p.id].qty += Number(item.quantity);
      statsMap[p.id].revenue += Number(item.subtotal);
      totalRevenue += Number(item.subtotal);
    });

    const sorted = Object.values(statsMap).sort((a, b) => b.revenue - a.revenue);

    // ABC analysis
    let cumulative = 0;
    const withAbc = sorted.map(p => {
      cumulative += p.revenue;
      const pct = totalRevenue > 0 ? (p.revenue / totalRevenue) * 100 : 0;
      const cumPct = totalRevenue > 0 ? (cumulative / totalRevenue) * 100 : 0;
      const abcClass = cumPct <= 70 ? 'A' : cumPct <= 90 ? 'B' : 'C';
      return { ...p, revenuePercent: pct, cumulativePercent: cumPct, abcClass };
    });

    return { startDate, endDate, totalRevenue, products: withAbc };
  }
}