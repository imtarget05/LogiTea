import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import api from '../api/client';
import { Ingredient } from '../types';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';

export default function IngredientsScreen({ navigation }: any) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<Ingredient[]>('/ingredients');
      setIngredients(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load ingredients');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const lowStockItems = ingredients.filter(
    (i) => Number(i.current_stock) <= Number(i.min_stock_level),
  );

  const renderItem = ({ item }: { item: Ingredient }) => {
    const isLow = Number(item.current_stock) <= Number(item.min_stock_level);
    return (
      <Card
        onPress={() => navigation.navigate('IngredientDetail', { id: item.id })}
        style={isLow ? styles.lowStock : undefined}
      >
        <View style={styles.itemRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemCode}>{item.code}</Text>
          </View>
          <View style={styles.itemRight}>
            <Text style={[styles.stock, isLow && styles.stockLow]}>
              {item.current_stock} {item.unit}
            </Text>
            {isLow && <Text style={styles.lowLabel}>LOW</Text>}
          </View>
        </View>
      </Card>
    );
  };

  if (loading) return <LoadingSpinner message="Loading ingredients..." />;
  if (error) return <ErrorMessage message={error} onRetry={fetchData} />;

  return (
    <View style={styles.container}>
      {lowStockItems.length > 0 && (
        <View style={styles.alertBanner}>
          <Text style={styles.alertText}>
            {lowStockItems.length} ingredient{lowStockItems.length > 1 ? 's' : ''} low on stock
          </Text>
        </View>
      )}
      <FlatList
        data={ingredients}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchData} />}
        contentContainerStyle={ingredients.length === 0 ? { flex: 1 } : { paddingBottom: 16 }}
        ListEmptyComponent={<EmptyState title="No ingredients" />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    padding: 16,
  },
  alertBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400E',
    textAlign: 'center',
  },
  lowStock: {
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  itemCode: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 2,
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  stock: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  stockLow: {
    color: '#EF4444',
  },
  lowLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EF4444',
    marginTop: 2,
  },
});
