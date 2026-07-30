import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { apiClient } from '../api/client';

interface SyncConfig {
  id?: string;
  sheet_id: string;
  sheet_url?: string;
  is_active: boolean;
  last_sync_at?: string;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  total_records: number;
  created_records: number;
  updated_records: number;
  error_records: number;
  created_at: string;
}

export default function SyncScreen() {
  const [config, setConfig] = useState<SyncConfig | null>(null);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetchConfig();
    fetchLogs();
  }, []);

  const fetchConfig = async () => {
    try {
      const response = await apiClient.get('/sync/config');
      if (response.data) {
        setConfig(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch config:', error);
    }
  };

  const fetchLogs = async () => {
    try {
      const response = await apiClient.get('/sync/logs');
      setLogs(response.data || []);
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const response = await apiClient.post('/sync/push', {
        rows: [],
        warehouse_id: '',
        config: {
          column_mapping: {},
          auto_create_products: true,
          auto_update_products: true,
          auto_delete_products: false,
        },
      });

      const result = response.data;
      Alert.alert(
        'Đồng bộ thành công',
        `Tạo mới: ${result.created}\nCập nhật: ${result.updated}\nLỗi: ${result.errors?.length || 0}`
      );
      fetchLogs();
    } catch (error) {
      Alert.alert('Lỗi', 'Có lỗi xảy ra khi đồng bộ');
    } finally {
      setSyncing(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCESS': return '#16a34a';
      case 'PARTIAL': return '#d97706';
      case 'FAILED': return '#dc2626';
      default: return '#6b7280';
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
    <ScrollView style={styles.container}>
      {/* Info Card */}
      <View style={styles.infoCard}>
        <Text style={styles.infoIcon}>📋</Text>
        <Text style={styles.infoTitle}>Đồng bộ Google Sheets</Text>
        <Text style={styles.infoDesc}>
          Push dữ liệu từ Google Sheets về InvenTrack.{'\n'}
          Cấu hình column mapping để ánh xạ dữ liệu.
        </Text>
      </View>

      {/* Config Status */}
      <View style={styles.configCard}>
        <Text style={styles.configTitle}>Trạng thái kết nối</Text>
        {config ? (
          <View style={styles.configRow}>
            <View style={styles.configItem}>
              <Text style={styles.configLabel}>Sheet ID</Text>
              <Text style={styles.configValue} numberOfLines={1}>
                {config.sheet_id?.substring(0, 20)}...
              </Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: config.is_active ? '#dcfce7' : '#f3f4f6' }]}>
              <Text style={[styles.statusText, { color: config.is_active ? '#16a34a' : '#6b7280' }]}>
                {config.is_active ? 'Active' : 'Inactive'}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.noConfig}>Chưa cấu hình Google Sheets</Text>
        )}
      </View>

      {/* Sync Button */}
      <TouchableOpacity
        style={[styles.syncButton, (!config || syncing) && styles.syncButtonDisabled]}
        onPress={handleSync}
        disabled={!config || syncing}
      >
        {syncing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.syncButtonText}>🔄 Đồng bộ ngay</Text>
        )}
      </TouchableOpacity>

      {/* Sync Logs */}
      <View style={styles.logsSection}>
        <Text style={styles.logsTitle}>Lịch sử đồng bộ</Text>
        {logs.map((log) => (
          <View key={log.id} style={styles.logCard}>
            <View style={styles.logHeader}>
              <Text style={styles.logTime}>
                {new Date(log.created_at).toLocaleString('vi-VN')}
              </Text>
              <View style={[styles.logStatus, { backgroundColor: getStatusColor(log.status) + '20' }]}>
                <Text style={[styles.logStatusText, { color: getStatusColor(log.status) }]}>
                  {log.status}
                </Text>
              </View>
            </View>
            <View style={styles.logStats}>
              <Text style={styles.logStat}>Tổng: {log.total_records}</Text>
              <Text style={[styles.logStat, { color: '#16a34a' }]}>+{log.created_records}</Text>
              <Text style={[styles.logStat, { color: '#2563eb' }]}>~{log.updated_records}</Text>
              {log.error_records > 0 && (
                <Text style={[styles.logStat, { color: '#dc2626' }]}>✗{log.error_records}</Text>
              )}
            </View>
          </View>
        ))}
        {logs.length === 0 && (
          <Text style={styles.noLogs}>Chưa có lịch sử đồng bộ</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  infoCard: {
    backgroundColor: '#eff6ff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  infoIcon: { fontSize: 24, marginBottom: 8 },
  infoTitle: { fontSize: 16, fontWeight: '600', color: '#1e40af', marginBottom: 4 },
  infoDesc: { fontSize: 13, color: '#3b82f6', lineHeight: 18 },
  configCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  configTitle: { fontSize: 14, fontWeight: '600', color: '#1f2937', marginBottom: 12 },
  configRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  configItem: { flex: 1 },
  configLabel: { fontSize: 11, color: '#6b7280' },
  configValue: { fontSize: 14, color: '#1f2937', fontFamily: 'monospace' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '600' },
  noConfig: { fontSize: 14, color: '#6b7280', fontStyle: 'italic' },
  syncButton: {
    backgroundColor: '#2563eb',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  syncButtonDisabled: { backgroundColor: '#93c5fd' },
  syncButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  logsSection: { paddingHorizontal: 16, paddingBottom: 24 },
  logsTitle: { fontSize: 16, fontWeight: '600', color: '#1f2937', marginBottom: 12 },
  logCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  logTime: { fontSize: 12, color: '#6b7280' },
  logStatus: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  logStatusText: { fontSize: 11, fontWeight: '600' },
  logStats: { flexDirection: 'row', gap: 12 },
  logStat: { fontSize: 12, color: '#6b7280' },
  noLogs: { textAlign: 'center', color: '#6b7280', marginTop: 16 },
});