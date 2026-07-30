import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { apiClient } from '../api/client';

interface Product {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantity_on_hand: number;
  min_stock_level: number;
  selling_price: number;
  is_active: boolean;
}

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await apiClient.get('/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  const getStockStatus = (product: Product) => {
    if (product.quantity_on_hand <= 0) {
      return { text: 'Hết hàng', color: '#dc2626', bg: '#fef2f2' };
    }
    if (product.quantity_on_hand <= product.min_stock_level) {
      return { text: 'Sắp hết', color: '#d97706', bg: '#fffbeb' };
    }
    return { text: 'Còn hàng', color: '#16a34a', bg: '#f0fdf4' };
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
  };

  const renderItem = ({ item }: { item: Product }) => {
    const status = getStockStatus(item);
    
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.sku}>{item.sku}</Text>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.color }]}>{status.text}</Text>
          </View>
        </View>
        <Text style={styles.name}>{item.name}</Text>
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.label}>Tồn kho</Text>
            <Text style={styles.value}>{item.quantity_on_hand} {item.unit}</Text>
          </View>
          <View style={styles.priceBox}>
            <Text style={styles.label}>Giá bán</Text>
            <Text style={styles.price}>{formatCurrency(item.selling_price)}</Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm kiếm sản phẩm..."
          value={search}
          onChangeText={setSearch}
        />
      </View>
      
      <FlatList
        data={filteredProducts}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {search ? 'Không tìm thấy sản phẩm' : 'Chưa có sản phẩm nào'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  searchBox: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  searchInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  list: { padding: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sku: { fontSize: 12, color: '#6b7280', fontFamily: 'monospace' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  name: { fontSize: 16, fontWeight: '600', color: '#1f2937', marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 11, color: '#6b7280', marginBottom: 2 },
  value: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
  priceBox: { alignItems: 'flex-end' },
  price: { fontSize: 14, fontWeight: '600', color: '#2563eb' },
  empty: { textAlign: 'center', color: '#6b7280', marginTop: 32 },
});