import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TextInput, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import api from '../api/client';
import { Product } from '../types';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';

interface CartItem {
  product: Product;
  quantity: number;
  size: string;
  sugar_level: string;
  ice_level: string;
}

export default function CreateOrderScreen({ navigation }: any) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<Product[]>('/products');
        setProducts(data.filter((p) => p.is_active));
      } catch {
        Alert.alert('Error', 'Failed to load products');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          size: 'M',
          sugar_level: '100%',
          ice_level: '100%',
        },
      ];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === id ? { ...c, quantity: Math.max(1, c.quantity + delta) } : c,
        )
        .filter((c) => c.quantity > 0),
    );
  };

  const total = cart.reduce((sum, c) => sum + c.product.base_price * c.quantity, 0);

  const submitOrder = async () => {
    if (cart.length === 0) {
      Alert.alert('Error', 'Add at least one item');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        customer_name: customerName || undefined,
        table_number: tableNumber || undefined,
        status: 'PENDING',
        total_amount: total,
        items: cart.map((c) => ({
          product_id: c.product.id,
          quantity: c.quantity,
          size: c.size,
          sugar_level: c.sugar_level,
          ice_level: c.ice_level,
          unit_price: c.product.base_price,
          subtotal: c.product.base_price * c.quantity,
        })),
      };
      await api.post('/orders', payload);
      Alert.alert('Success', 'Order created!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading products..." />;

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Customer Info</Text>
      <Card>
        <TextInput
          style={styles.input}
          placeholder="Customer name"
          placeholderTextColor="#9CA3AF"
          value={customerName}
          onChangeText={setCustomerName}
        />
        <TextInput
          style={styles.input}
          placeholder="Table number"
          placeholderTextColor="#9CA3AF"
          value={tableNumber}
          onChangeText={setTableNumber}
          keyboardType="number-pad"
        />
      </Card>

      <Text style={styles.sectionTitle}>Products</Text>
      <View style={styles.productGrid}>
        {products.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={styles.productBtn}
            onPress={() => addToCart(p)}
          >
            <Text style={styles.productName}>{p.name}</Text>
            <Text style={styles.productPrice}>${Number(p.base_price).toFixed(2)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {cart.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Cart</Text>
          {cart.map((c) => (
            <Card key={c.product.id}>
              <View style={styles.cartRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cartName}>{c.product.name}</Text>
                  <Text style={styles.cartPrice}>
                    ${Number(c.product.base_price).toFixed(2)} each
                  </Text>
                </View>
                <View style={styles.qtyRow}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(c.product.id, -1)}
                  >
                    <Text style={styles.qtyBtnText}>-</Text>
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{c.quantity}</Text>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(c.product.id, 1)}
                  >
                    <Text style={styles.qtyBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))}

          <Card style={styles.totalCard}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
            </View>
          </Card>

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={submitOrder}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Create Order</Text>
            )}
          </TouchableOpacity>
        </>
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#111827',
    marginBottom: 8,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  productBtn: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    width: '48%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F46E5',
    marginTop: 4,
  },
  cartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cartName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  cartPrice: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4F46E5',
  },
  qtyValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    minWidth: 20,
    textAlign: 'center',
  },
  totalCard: {
    marginTop: 4,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  submitBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  submitText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
