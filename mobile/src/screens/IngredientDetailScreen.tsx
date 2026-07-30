import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, FlatList } from 'react-native';
import api from '../api/client';
import { Ingredient, IngredientBatch } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import Card from '../components/Card';

export default function IngredientDetailScreen({ route }: any) {
  const { id } = route.params;
  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [batches, setBatches] = useState<IngredientBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [ingRes, batchRes] = await Promise.all([
          api.get<Ingredient>(`/ingredients/${id}`),
          api.get<IngredientBatch[]>(`/ingredients/batches?ingredient_id=${id}`),
        ]);
        setIngredient(ingRes.data);
        setBatches(batchRes.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load ingredient');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} />;
  if (!ingredient) return <ErrorMessage message="Ingredient not found" />;

  const isLow = Number(ingredient.current_stock) <= Number(ingredient.min_stock_level);

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.name}>{ingredient.name}</Text>
        <Text style={styles.code}>{ingredient.code}</Text>
        <View style={styles.stockRow}>
          <Text style={[styles.stockValue, isLow && styles.stockLow]}>
            {ingredient.current_stock} {ingredient.unit}
          </Text>
          {isLow && <Text style={styles.lowBadge}>LOW STOCK</Text>}
        </View>
        <Text style={styles.minStock}>
          Min stock level: {ingredient.min_stock_level} {ingredient.unit}
        </Text>
      </Card>

      <Text style={styles.sectionTitle}>Batches (FEFO)</Text>
      {batches.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>No batches</Text>
        </Card>
      ) : (
        batches.map((batch) => {
          const expiring = new Date(batch.expiry_date) < new Date(Date.now() + 7 * 86400000);
          return (
            <Card key={batch.id} style={expiring ? styles.expiring : undefined}>
              <View style={styles.batchHeader}>
                <Text style={styles.batchCode}>{batch.batch_code}</Text>
                {expiring && <Text style={styles.expiringLabel}>Expiring</Text>}
              </View>
              <Text style={styles.batchDetail}>
                Remaining: {batch.remaining_quantity} | Received: {batch.received_date}
              </Text>
              <Text style={styles.batchDetail}>Expires: {batch.expiry_date}</Text>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    padding: 16,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  code: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 2,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  stockValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#4F46E5',
  },
  stockLow: {
    color: '#EF4444',
  },
  lowBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  minStock: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  expiring: {
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  batchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  batchCode: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  expiringLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  batchDetail: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
});
