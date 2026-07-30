import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import api from '../api/client';
import { Supplier } from '../types';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';

export default function SuppliersScreen() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<Supplier[]>('/suppliers');
      setSuppliers(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const renderItem = ({ item }: { item: Supplier }) => (
    <Card>
      <Text style={styles.name}>{item.name}</Text>
      {item.contact_info && <Text style={styles.info}>{item.contact_info}</Text>}
      {item.address && <Text style={styles.info}>{item.address}</Text>}
    </Card>
  );

  if (loading) return <LoadingSpinner message="Loading suppliers..." />;
  if (error) return <ErrorMessage message={error} onRetry={fetchData} />;

  return (
    <View style={styles.container}>
      <FlatList
        data={suppliers}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchData} />}
        contentContainerStyle={suppliers.length === 0 ? { flex: 1 } : { paddingBottom: 16 }}
        ListEmptyComponent={<EmptyState title="No suppliers" />}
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
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  info: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
});
