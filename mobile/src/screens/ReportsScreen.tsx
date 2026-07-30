import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, RefreshControl, TextInput, TouchableOpacity,
} from 'react-native';
import api from '../api/client';
import { DashboardSummary, RevenueReport, TopProductsReport } from '../types';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

type Tab = 'overview' | 'revenue' | 'top';

export default function ReportsScreen() {
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [revenue, setRevenue] = useState<RevenueReport | null>(null);
  const [topProducts, setTopProducts] = useState<TopProductsReport | null>(null);

  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-07-31');

  const fetchDashboard = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<DashboardSummary>('/reports/dashboard');
      setDashboard(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchRevenue = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<RevenueReport>('/reports/revenue', {
        params: { startDate, endDate },
      });
      setRevenue(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load revenue report');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [startDate, endDate]);

  const fetchTopProducts = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<TopProductsReport>('/reports/top-products', {
        params: { startDate, endDate },
      });
      setTopProducts(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load top products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    setLoading(true);
    if (tab === 'overview') fetchDashboard();
    else if (tab === 'revenue') fetchRevenue();
    else fetchTopProducts();
  }, [tab, fetchDashboard, fetchRevenue, fetchTopProducts]);

  const onRefresh = () => {
    setRefreshing(true);
    if (tab === 'overview') fetchDashboard();
    else if (tab === 'revenue') fetchRevenue();
    else fetchTopProducts();
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'revenue', label: 'Revenue' },
    { key: 'top', label: 'Top Products' },
  ];

  const renderOverview = () => {
    if (!dashboard) return null;
    return (
      <>
        <View style={styles.row}>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>{dashboard.today.totalOrders}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>{dashboard.today.paidOrders}</Text>
            <Text style={styles.statLabel}>Paid</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>
              ${Number(dashboard.today.revenue).toFixed(0)}
            </Text>
            <Text style={styles.statLabel}>Revenue</Text>
          </Card>
        </View>

        {dashboard.alerts.lowStock.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Low Stock</Text>
            {dashboard.alerts.lowStock.map((i) => (
              <Card key={i.id} style={styles.alert}>
                <Text style={styles.alertTitle}>{i.name}</Text>
                <Text style={styles.alertDetail}>
                  {i.current_stock} / {i.min_stock_level} {i.unit}
                </Text>
              </Card>
            ))}
          </>
        )}
      </>
    );
  };

  const renderRevenue = () => {
    if (!revenue) return null;
    return (
      <>
        <View style={styles.dateRow}>
          <TextInput style={styles.dateInput} value={startDate} onChangeText={setStartDate} />
          <Text style={styles.dateSep}>to</Text>
          <TextInput style={styles.dateInput} value={endDate} onChangeText={setEndDate} />
        </View>
        <Card style={styles.revenueCard}>
          <Text style={styles.revenueLabel}>Total Revenue</Text>
          <Text style={styles.revenueValue}>${Number(revenue.totalRevenue).toFixed(2)}</Text>
          <Text style={styles.revenueCount}>{revenue.orderCount} orders</Text>
        </Card>
        {revenue.orders.slice(0, 10).map((o) => (
          <Card key={o.id}>
            <View style={styles.orderRow}>
              <Text style={styles.orderCode}>{o.order_code}</Text>
              <Text style={styles.orderTotal}>${Number(o.total_amount).toFixed(2)}</Text>
            </View>
          </Card>
        ))}
      </>
    );
  };

  const renderTopProducts = () => {
    if (!topProducts) return null;
    return (
      <>
        <View style={styles.dateRow}>
          <TextInput style={styles.dateInput} value={startDate} onChangeText={setStartDate} />
          <Text style={styles.dateSep}>to</Text>
          <TextInput style={styles.dateInput} value={endDate} onChangeText={setEndDate} />
        </View>
        <Card>
          <Text style={styles.revenueLabel}>Total Revenue</Text>
          <Text style={styles.revenueValue}>${Number(topProducts.totalRevenue).toFixed(2)}</Text>
        </Card>
        {topProducts.products.map((p, idx) => (
          <Card key={p.id}>
            <View style={styles.productRow}>
              <View style={styles.rankCircle}>
                <Text style={styles.rankText}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{p.name}</Text>
                <Text style={styles.productQty}>Sold: {p.qty}</Text>
              </View>
              <View style={styles.productRight}>
                <Text style={styles.productRevenue}>${Number(p.revenue).toFixed(2)}</Text>
                <View style={[styles.abcBadge, { backgroundColor: p.abcClass === 'A' ? '#D1FAE5' : p.abcClass === 'B' ? '#FEF3C7' : '#FEE2E2' }]}>
                  <Text style={[styles.abcText, { color: p.abcClass === 'A' ? '#065F46' : p.abcClass === 'B' ? '#92400E' : '#991B1B' }]}>
                    {p.abcClass}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        ))}
      </>
    );
  };

  if (loading && !refreshing) return <LoadingSpinner message="Loading reports..." />;
  if (error) return <ErrorMessage message={error} onRetry={onRefresh} />;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.tabRow}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'overview' && renderOverview()}
      {tab === 'revenue' && renderRevenue()}
      {tab === 'top' && renderTopProducts()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    padding: 16,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#4F46E5',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#fff',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    marginBottom: 0,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#4F46E5',
  },
  statLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  alert: {
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
    marginBottom: 8,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  alertDetail: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  dateInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    color: '#111827',
  },
  dateSep: {
    fontSize: 14,
    color: '#6B7280',
  },
  revenueCard: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  revenueLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  revenueValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#059669',
    marginTop: 4,
  },
  revenueCount: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  orderCode: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  orderTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  productQty: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 1,
  },
  productRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  productRevenue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F46E5',
  },
  abcBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  abcText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
