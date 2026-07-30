'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface DashboardStats {
  total_products: number;
  total_cost_value: number;
  total_selling_value: number;
  low_stock_count: number;
  out_of_stock_count: number;
  recent_movements: any[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    const userData = localStorage.getItem('user');
    
    if (!token) {
      router.push('/login');
      return;
    }

    if (userData) {
      setUser(JSON.parse(userData));
    }

    fetchDashboard();
  }, [router]);

  const fetchDashboard = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/inventory/summary`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setStats(data.data || data);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(value);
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
            <h1 className="text-xl font-bold text-green-600">📦 InvenTrack</h1>
            <span className="text-sm text-gray-500">Dashboard</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">
              Xin chào, {user?.full_name || 'User'}
            </span>
            <button
              onClick={handleLogout}
              className="px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded-md"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="text-sm text-gray-500 mb-1">Tổng sản phẩm</div>
            <div className="text-2xl font-bold text-gray-800">
              {stats?.total_products || 0}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="text-sm text-gray-500 mb-1">Giá trị tồn kho (vốn)</div>
            <div className="text-2xl font-bold text-blue-600">
              {formatCurrency(stats?.total_cost_value || 0)}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="text-sm text-gray-500 mb-1">Sắp hết hàng</div>
            <div className="text-2xl font-bold text-amber-600">
              {stats?.low_stock_count || 0}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="text-sm text-gray-500 mb-1">Hết hàng</div>
            <div className="text-2xl font-bold text-red-600">
              {stats?.out_of_stock_count || 0}
            </div>
          </div>
        </div>

        {/* Navigation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <a href="/dashboard/products" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">📦</div>
            <h3 className="font-semibold text-gray-800">Sản phẩm</h3>
            <p className="text-sm text-gray-500 mt-1">Quản lý sản phẩm, tồn kho</p>
          </a>

          <a href="/dashboard/inventory" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">📊</div>
            <h3 className="font-semibold text-gray-800">Nhập/Xuất kho</h3>
            <p className="text-sm text-gray-500 mt-1">Tạo phiếu nhập, xuất, điều chỉnh</p>
          </a>

          <a href="/dashboard/warehouses" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">🏭</div>
            <h3 className="font-semibold text-gray-800">Kho hàng</h3>
            <p className="text-sm text-gray-500 mt-1">Quản lý đa kho</p>
          </a>

          <a href="/dashboard/sync" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">🔄</div>
            <h3 className="font-semibold text-gray-800">Google Sheets</h3>
            <p className="text-sm text-gray-500 mt-1">Đồng bộ dữ liệu từ Sheet</p>
          </a>

          <a href="/dashboard/templates" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">📋</div>
            <h3 className="font-semibold text-gray-800">Template</h3>
            <p className="text-sm text-gray-500 mt-1">Áp dụng template ngành nghề</p>
          </a>

          <a href="/dashboard/reports" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">📈</div>
            <h3 className="font-semibold text-gray-800">Báo cáo</h3>
            <p className="text-sm text-gray-500 mt-1">Thống kê, phân tích</p>
          </a>

          <a href="/dashboard/ai" className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">🤖</div>
            <h3 className="font-semibold text-gray-800">AI Phân Tích</h3>
            <p className="text-sm text-gray-500 mt-1">Báo cáo AI, cảnh báo thông minh</p>
          </a>
        </div>

        {/* Recent Movements */}
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-800">Hoạt động gần đây</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Thời gian</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Sản phẩm</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Loại</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Số lượng</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stats?.recent_movements?.map((movement: any) => {
                  const mType = movement.movement_type || movement.type;
                  const pName = movement.product?.name || movement.product_name || '-';
                  const pSku = movement.product?.sku || movement.product_sku || '';
                  return (
                    <tr key={movement.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {new Date(movement.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className="font-medium">{pName}</span>
                        {pSku && <span className="text-gray-500 ml-2">({pSku})</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          mType === 'IN' || mType === 'ADJUSTMENT_IN' || mType === 'ORDER_IN' ? 'bg-green-100 text-green-700' :
                          mType === 'OUT' || mType === 'ADJUSTMENT_OUT' || mType === 'ORDER_OUT' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {mType === 'IN' || mType === 'ADJUSTMENT_IN' || mType === 'ORDER_IN' ? 'Nhập' : 
                           mType === 'OUT' || mType === 'ADJUSTMENT_OUT' || mType === 'ORDER_OUT' ? 'Xuất' : 
                           mType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        {mType === 'IN' || mType === 'ADJUSTMENT_IN' || mType === 'ORDER_IN' ? '+' : '-'}{movement.quantity}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {movement.notes || '-'}
                      </td>
                    </tr>
                  );
                }) || (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                      Chưa có hoạt động nào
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