import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import api from '../api/client';
import { Product } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import Badge from '../components/Badge';
import Card from '../components/Card';

export default function ProductDetailScreen({ route }: any) {
  const { id } = route.params;
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<Product>(`/products/${id}`);
        setProduct(data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load product');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} />;
  if (!product) return <ErrorMessage message="Product not found" />;

  return (
    <ScrollView style={styles.container}>
      <Card>
        <View style={styles.header}>
          <Text style={styles.name}>{product.name}</Text>
          {product.is_active ? <Badge label="ACTIVE" /> : <Badge label="INACTIVE" />}
        </View>
        <Text style={styles.code}>{product.code}</Text>
        {product.categories && (
          <Text style={styles.category}>{product.categories.name}</Text>
        )}
        <View style={styles.prices}>
          {product.price_s != null && (
            <Text style={styles.sizePrice}>Size S: {Number(product.price_s).toLocaleString()}₫</Text>
          )}
          <Text style={styles.price}>Size M: {Number(product.base_price).toLocaleString()}₫</Text>
          {product.price_l != null && (
            <Text style={styles.sizePrice}>Size L: {Number(product.price_l).toLocaleString()}₫</Text>
          )}
        </View>
        {product.toppings && (
          <Text style={styles.toppings}>Topping: {product.toppings}</Text>
        )}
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
    marginBottom: 4,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  code: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
  category: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  prices: {
    marginTop: 16,
  },
  price: {
    fontSize: 28,
    fontWeight: '700',
    color: '#4F46E5',
  },
  sizePrice: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 4,
  },
  toppings: {
    fontSize: 14,
    color: '#374151',
    marginTop: 12,
    fontStyle: 'italic',
  },
});
