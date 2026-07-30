'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface SyncConfig {
  id?: string;
  sheet_id: string;
  sheet_name?: string;
  sheet_url?: string;
  sync_direction: string;
  sync_frequency: string;
  column_mapping: Record<string, string>;
  auto_create_products: boolean;
  auto_update_products: boolean;
  auto_delete_products: boolean;
  is_active: boolean;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  total_records: number;
  created_records: number;
  updated_records: number;
  deleted_records: number;
  error_records: number;
  created_at: string;
}

export default function SyncPage() {
  const router = useRouter();
  const [config, setConfig] = useState<SyncConfig | null>(null);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  // Form state
  const [sheetUrl, setSheetUrl] = useState('');
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({
    sku: 'A',
    name: 'B',
    category: 'C',
    unit: 'D',
    cost_price: 'E',
    selling_price: 'F',
    quantity: 'G',
    min_stock: 'H',
  });
  const [autoCreate, setAutoCreate] = useState(true);
  const [autoUpdate, setAutoUpdate] = useState(true);
  const [autoDelete, setAutoDelete] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchConfig();
    fetchLogs();
  }, [router]);

  const fetchConfig = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/sync/config`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const rawData = await response.json();
        const data = rawData.data || rawData;
        if (data) {
          setConfig(data);
          setSheetUrl(data.sheet_url || '');
          setColumnMapping(data.column_mapping || columnMapping);
          setAutoCreate(data.auto_create_products ?? true);
          setAutoUpdate(data.auto_update_products ?? true);
          setAutoDelete(data.auto_delete_products ?? false);
        }
      }
    } catch (error) {
      console.error('Failed to fetch config:', error);
    }
  };

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/sync/logs`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const rawData = await response.json();
        setLogs(rawData.data || rawData);
      }
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const sheetId = extractSheetId(sheetUrl);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      
      const response = await fetch(`${apiUrl}/sync/config`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sheet_id: sheetId,
          sheet_url: sheetUrl,
          column_mapping: columnMapping,
          auto_create_products: autoCreate,
          auto_update_products: autoUpdate,
          auto_delete_products: autoDelete,
          is_active: true,
        }),
      });

      if (response.ok) {
        alert('Đã lưu cấu hình!');
        setShowConfig(false);
        fetchConfig();
      }
    } catch (error) {
      console.error('Failed to save config:', error);
      alert('Có lỗi xảy ra');
    }
  };

  const handlePushFromSheet = async () => {
    setSyncing(true);
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/sync/push`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rows: [], // Will be fetched from Google Sheets API
          warehouse_id: '', // Default warehouse
          config: {
            column_mapping: columnMapping,
            auto_create_products: autoCreate,
            auto_update_products: autoUpdate,
            auto_delete_products: autoDelete,
          },
        }),
      });

      if (response.ok) {
        const result = await response.json();
        alert(`Đồng bộ thành công!\n- Tạo mới: ${result.created}\n- Cập nhật: ${result.updated}\n- Lỗi: ${result.errors?.length || 0}`);
        fetchLogs();
      } else {
        alert('Có lỗi xảy ra khi đồng bộ');
      }
    } catch (error) {
      console.error('Failed to sync:', error);
      alert('Có lỗi xảy ra');
    } finally {
      setSyncing(false);
    }
  };

  const extractSheetId = (url: string): string => {
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : url;
  };

  const updateColumnMapping = (field: string, column: string) => {
    setColumnMapping(prev => ({ ...prev, [field]: column }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg">Đang tải...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a href="/dashboard" className="text-green-600 hover:text-green-700">← Back</a>
            <h1 className="text-xl font-bold text-gray-800">🔄 Đồng Bộ Google Sheets</h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-blue-800 mb-2">📋 Hướng dẫn</h3>
          <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
            <li>Tạo Google Sheet theo mẫu (hoặc dùng template có sẵn)</li>
            <li>Nhập URL Google Sheet vào cấu hình bên dưới</li>
            <li>Ánh xạ các cột Sheet với trường dữ liệu</li>
            <li>Nhấn "Đồng bộ ngay" để push dữ liệu từ Sheet về kho</li>
          </ol>
        </div>

        {/* Config Section */}
        <div className="bg-white rounded-lg shadow-sm border mb-6">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Cấu hình đồng bộ</h3>
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-md"
            >
              {showConfig ? 'Ẩn' : 'Chỉnh sửa'}
            </button>
          </div>

          {showConfig && (
            <div className="p-6 space-y-4">
              {/* Sheet URL */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Google Sheet URL
                </label>
                <input
                  type="text"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-green-500"
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
              </div>

              {/* Column Mapping */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Ánh xạ cột (Column Mapping)
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { field: 'sku', label: 'SKU' },
                    { field: 'name', label: 'Tên SP' },
                    { field: 'category', label: 'Danh mục' },
                    { field: 'unit', label: 'Đơn vị' },
                    { field: 'cost_price', label: 'Giá vốn' },
                    { field: 'selling_price', label: 'Giá bán' },
                    { field: 'quantity', label: 'Số lượng' },
                    { field: 'min_stock', label: 'Tồn tối thiểu' },
                  ].map(({ field, label }) => (
                    <div key={field} className="flex items-center gap-2">
                      <span className="text-sm text-gray-600 w-24">{label}:</span>
                      <input
                        type="text"
                        value={columnMapping[field] || ''}
                        onChange={(e) => updateColumnMapping(field, e.target.value)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded text-sm text-center"
                        placeholder="A"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Sync Options */}
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoCreate}
                    onChange={(e) => setAutoCreate(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm text-gray-700">Tự động tạo sản phẩm mới</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoUpdate}
                    onChange={(e) => setAutoUpdate(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm text-gray-700">Tự động cập nhật sản phẩm cũ</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoDelete}
                    onChange={(e) => setAutoDelete(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm text-gray-700">Tự động xóa sản phẩm (status=Delete)</span>
                </label>
              </div>

              <button
                onClick={handleSaveConfig}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
              >
                Lưu cấu hình
              </button>
            </div>
          )}

          {!showConfig && config && (
            <div className="p-6">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Sheet ID:</span>
                  <span className="ml-2 font-mono">{config.sheet_id?.substring(0, 20)}...</span>
                </div>
                <div>
                  <span className="text-gray-500">Trạng thái:</span>
                  <span className={`ml-2 px-2 py-0.5 rounded text-xs ${
                    config.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {config.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Lần sync cuối:</span>
                  <span className="ml-2">
                    {config.last_sync_at ? new Date(config.last_sync_at).toLocaleString('vi-VN') : 'Chưa sync'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sync Button */}
        <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-800">Đồng bộ ngay</h3>
              <p className="text-sm text-gray-500 mt-1">
                Push dữ liệu từ Google Sheets về InvenTrack
              </p>
            </div>
            <button
              onClick={handlePushFromSheet}
              disabled={syncing || !config}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {syncing ? 'Đang đồng bộ...' : '🔄 Đồng bộ ngay'}
            </button>
          </div>
        </div>

        {/* Sync Logs */}
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-800">Lịch sử đồng bộ</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Thời gian</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Loại</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Trạng thái</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tổng</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tạo mới</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Cập nhật</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Lỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {new Date(log.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700">
                        {log.sync_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        log.status === 'SUCCESS' ? 'bg-green-100 text-green-700' :
                        log.status === 'PARTIAL' ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">{log.total_records}</td>
                    <td className="px-4 py-3 text-sm text-green-600">+{log.created_records}</td>
                    <td className="px-4 py-3 text-sm text-blue-600">~{log.updated_records}</td>
                    <td className="px-4 py-3 text-sm text-red-600">{log.error_records}</td>
                  </tr>
                )) || (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      Chưa có lịch sử đồng bộ
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}