import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, FlatList } from 'react-native';
import api from '../api/client';
import { Order } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import Card from '../components/Card';
import Badge from '../components/Badge';

export default function OrderDetailScreen({ route }: any) {
  const { id } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<Order>(`/orders/${id}`);
        setOrder(data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load order');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} />;
  if (!order) return <ErrorMessage message="Order not found" />;

  return (
    <ScrollView style={styles.container}>
      <Card>
        <View style={styles.header}>
          <Text style={styles.code}>{order.order_code}</Text>
          <Badge label={order.status} />
        </View>
        {order.customer_name && (
          <Text style={styles.info}>Customer: {order.customer_name}</Text>
        )}
        {order.table_number && (
          <Text style={styles.info}>Table: {order.table_number}</Text>
        )}
        {order.users && (
          <Text style={styles.info}>Staff: {order.users.full_name}</Text>
        )}
        <Text style={styles.info}>
          Date: {new Date(order.created_at).toLocaleString()}
        </Text>
        {order.payment_method && (
          <Text style={styles.info}>Payment: {order.payment_method}</Text>
        )}
      </Card>

      <Text style={styles.sectionTitle}>Items</Text>
      {order.order_items?.map((item) => (
        <Card key={item.id}>
          <View style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.products?.name || 'Product'}</Text>
              <Text style={styles.itemDetail}>
                {item.size && `Size: ${item.size}`}
                {item.size && item.sugar_level ? ' | ' : ''}
                {item.sugar_level && `Sugar: ${item.sugar_level}`}
                {item.sugar_level && item.ice_level ? ' | ' : ''}
                {item.ice_level && `Ice: ${item.ice_level}`}
              </Text>
              {item.topping_details && (
                <Text style={styles.itemDetail}>Toppings: {item.topping_details}</Text>
              )}
            </View>
            <View style={styles.itemRight}>
              <Text style={styles.qty}>x{item.quantity}</Text>
              <Text style={styles.subtotal}>${Number(item.subtotal).toFixed(2)}</Text>
            </View>
          </View>
        </Card>
      ))}

      <Card style={styles.totalCard}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>${Number(order.total_amount).toFixed(2)}</Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  code: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  info: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginTop: 8,
    marginBottom: 8,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  itemDetail: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  qty: {
    fontSize: 13,
    color: '#6B7280',
  },
  subtotal: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4F46E5',
    marginTop: 2,
  },
  totalCard: {
    marginTop: 4,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4F46E5',
  },
});
