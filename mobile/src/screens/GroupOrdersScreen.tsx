import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl, TouchableOpacity, TextInput, Alert } from 'react-native';
import api from '../api/client';
import { GroupOrder } from '../types';
import Card from '../components/Card';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';

export default function GroupOrdersScreen() {
  const [sessions, setSessions] = useState<GroupOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<GroupOrder[]>('/group-orders');
      setSessions(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load group orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createSession = async () => {
    if (!newName.trim()) return;
    try {
      await api.post('/group-orders', { name: newName.trim() });
      setNewName('');
      setShowCreate(false);
      fetchData();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create session');
    }
  };

  const closeSession = async (id: string) => {
    try {
      await api.patch(`/group-orders/${id}/close`);
      fetchData();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to close session');
    }
  };

  const renderItem = ({ item }: { item: GroupOrder }) => (
    <Card style={item.status === 'OPEN' ? styles.openCard : undefined}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{item.title}</Text>
        <Badge label={item.status} />
      </View>
      <Text style={styles.shareCode}>Share: {item.share_link}</Text>
      {item.users && <Text style={styles.creator}>By: {item.users.full_name}</Text>}
      {item.status === 'OPEN' && (
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => closeSession(item.id)}
        >
          <Text style={styles.closeBtnText}>Close Session</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.itemCount}>
        {item.group_order_items?.length || 0} item(s)
      </Text>
    </Card>
  );

  if (loading) return <LoadingSpinner message="Loading group orders..." />;
  if (error) return <ErrorMessage message={error} onRetry={fetchData} />;

  return (
    <View style={styles.container}>
      {showCreate ? (
        <Card style={styles.createCard}>
          <TextInput
            style={styles.input}
            placeholder="Session name"
            placeholderTextColor="#9CA3AF"
            value={newName}
            onChangeText={setNewName}
          />
          <View style={styles.createActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCreate(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.createBtn} onPress={createSession}>
              <Text style={styles.createBtnText}>Create</Text>
            </TouchableOpacity>
          </View>
        </Card>
      ) : (
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCreate(true)}
        >
          <Text style={styles.addButtonText}>+ New Group Order</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchData} />}
        contentContainerStyle={sessions.length === 0 ? { flex: 1 } : { paddingBottom: 16 }}
        ListEmptyComponent={<EmptyState title="No group orders" />}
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
  addButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  createCard: {
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#111827',
    marginBottom: 10,
  },
  createActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelBtn: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  createBtn: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
  },
  createBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  openCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#10B981',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  shareCode: {
    fontSize: 13,
    color: '#4F46E5',
    marginTop: 4,
    fontWeight: '500',
  },
  creator: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  itemCount: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  closeBtn: {
    backgroundColor: '#FEF3C7',
    borderRadius: 6,
    padding: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
});
