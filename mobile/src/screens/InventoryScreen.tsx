import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, ActivityIndicator } from 'react-native';
import { apiClient } from '../api/client';

interface Movement {
  id: string;
  movement_type: string;
  quantity: number;
  quantity_before: number;
  quantity_after: number;
  notes: string;
  created_at: string;
  product?: { name: string; sku: string };
  warehouse?: { name: string };
}

export default function InventoryScreen() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    product_id: '',
    warehouse_id: '',
    movement_type: 'IN',
    quantity: '',
    notes: '',
  });

  useEffect(() => {
    fetchMovements();
  }, []);

  const fetchMovements = async () => {
    try {
      const response = await apiClient.get('/inventory/movements');
      setMovements(response.data || []);
    } catch (error) {
      console.error('Failed to fetch movements:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMovement = async () => {
    if (!formData.product_id || !formData.warehouse_id || !formData.quantity) {
      Alert.alert('Lỗi', 'Vui lòng điền đầy đủ thông tin');
      return;
    }

    try {
      await apiClient.post('/inventory/movements', {
        ...formData,
        quantity: parseFloat(formData.quantity),
      });
      Alert.alert('Thành công', 'Đã tạo phiếu nhập/xuất');
      setShowForm(false);
      setFormData({ product_id: '', warehouse_id: '', movement_type: 'IN', quantity: '', notes: '' });
      fetchMovements();
    } catch (error: any) {
      Alert.alert('Lỗi', error.response?.data?.message || 'Có lỗi xảy ra');
    }
  };

  const getMovementLabel = (type: string) => {
    switch (type) {
      case 'IN': return { text: 'Nhập', color: '#16a34a', bg: '#dcfce7' };
      case 'OUT': return { text: 'Xuất', color: '#dc2626', bg: '#fef2f2' };
      case 'TRANSFER': return { text: 'Chuyển', color: '#2563eb', bg: '#dbeafe' };
      case 'ADJUSTMENT': return { text: 'Điều chỉnh', color: '#d97706', bg: '#fef3c7' };
      default: return { text: type, color: '#6b7280', bg: '#f3f4f6' };
    }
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
      {/* Action Button */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => setShowForm(!showForm)}
        >
          <Text style={styles.createButtonText}>+ Tạo phiếu mới</Text>
        </TouchableOpacity>
      </View>

      {/* Form */}
      {showForm && (
        <View style={styles.form}>
          <Text style={styles.formTitle}>Tạo phiếu nhập/xuất</Text>
          
          <TextInput
            style={styles.input}
            placeholder="Product ID"
            value={formData.product_id}
            onChangeText={(text) => setFormData({ ...formData, product_id: text })}
          />
          <TextInput
            style={styles.input}
            placeholder="Warehouse ID"
            value={formData.warehouse_id}
            onChangeText={(text) => setFormData({ ...formData, warehouse_id: text })}
          />
          
          <View style={styles.typeSelector}>
            {['IN', 'OUT', 'ADJUSTMENT'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.typeButton, formData.movement_type === type && styles.typeButtonActive]}
                onPress={() => setFormData({ ...formData, movement_type: type })}
              >
                <Text style={[styles.typeButtonText, formData.movement_type === type && styles.typeButtonTextActive]}>
                  {type === 'IN' ? 'Nhập' : type === 'OUT' ? 'Xuất' : 'Điều chỉnh'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Số lượng"
            value={formData.quantity}
            onChangeText={setFormData.quantity}
            keyboardType="numeric"
          />
          <TextInput
            style={styles.input}
            placeholder="Ghi chú"
            value={formData.notes}
            onChangeText={(text) => setFormData({ ...formData, notes: text })}
          />

          <View style={styles.formActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowForm(false)}>
              <Text style={styles.cancelBtnText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.submitBtn} onPress={handleCreateMovement}>
              <Text style={styles.submitBtnText}>Tạo phiếu</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Movements List */}
      <ScrollView style={styles.list}>
        {movements.map((movement) => {
          const label = getMovementLabel(movement.movement_type);
          return (
            <View key={movement.id} style={styles.movementCard}>
              <View style={styles.movementHeader}>
                <View style={[styles.badge, { backgroundColor: label.bg }]}>
                  <Text style={[styles.badgeText, { color: label.color }]}>{label.text}</Text>
                </View>
                <Text style={styles.time}>
                  {new Date(movement.created_at).toLocaleString('vi-VN', { 
                    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' 
                  })}
                </Text>
              </View>
              <Text style={styles.productName}>{movement.product?.name || 'N/A'}</Text>
              <View style={styles.movementStats}>
                <Text style={styles.stat}>{movement.quantity_before} → {movement.quantity_after}</Text>
                <Text style={[styles.quantity, { color: label.color }]}>
                  {movement.movement_type === 'IN' ? '+' : '-'}{movement.quantity}
                </Text>
              </View>
              {movement.notes && <Text style={styles.notes}>{movement.notes}</Text>}
            </View>
          );
        })}
        {movements.length === 0 && (
          <Text style={styles.empty}>Chưa có phiếu nhập/xuất nào</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  actionBar: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  createButton: { backgroundColor: '#16a34a', padding: 12, borderRadius: 8, alignItems: 'center' },
  createButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  form: { backgroundColor: '#fff', margin: 16, padding: 16, borderRadius: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 2 },
  formTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  input: { backgroundColor: '#f3f4f6', borderRadius: 8, padding: 12, fontSize: 14, marginBottom: 12 },
  typeSelector: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  typeButton: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#d1d5db', alignItems: 'center' },
  typeButtonActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  typeButtonText: { fontSize: 12, color: '#6b7280' },
  typeButtonTextActive: { color: '#fff', fontWeight: '600' },
  formActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#d1d5db', alignItems: 'center' },
  cancelBtnText: { color: '#6b7280' },
  submitBtn: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: '#16a34a', alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '600' },
  list: { flex: 1, padding: 16 },
  movementCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#e5e7eb' },
  movementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  time: { fontSize: 11, color: '#6b7280' },
  productName: { fontSize: 14, fontWeight: '600', color: '#1f2937', marginBottom: 8 },
  movementStats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stat: { fontSize: 12, color: '#6b7280' },
  quantity: { fontSize: 14, fontWeight: '600' },
  notes: { fontSize: 12, color: '#6b7280', marginTop: 8, fontStyle: 'italic' },
  empty: { textAlign: 'center', color: '#6b7280', marginTop: 32 },
});