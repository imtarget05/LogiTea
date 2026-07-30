'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface Product {
  id: string;
  sku: string;
  name: string;
  category?: { name: string };
  unit: string;
  cost_price: number;
  selling_price: number;
  quantity_on_hand: number;
  quantity_available: number;
  min_stock_level: number;
  is_active: boolean;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchProducts();
  }, [router]);

  const fetchProducts = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/products`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setProducts(data.data || data);
      }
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
      return <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-700">Hết hàng</span>;
    }
    if (product.quantity_on_hand <= product.min_stock_level) {
      return <span className="px-2 py-1 text-xs rounded-full bg-amber-100 text-amber-700">Sắp hết</span>;
    }
    return <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700">Còn hàng</span>;
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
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
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a href="/dashboard" className="text-green-600 hover:text-green-700">← Back</a>
            <h1 className="text-xl font-bold text-gray-800">📦 Sản phẩm</h1>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            + Thêm sản phẩm
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Search */}
        <div className="mb-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full md:w-80 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
            placeholder="Tìm kiếm theo tên hoặc SKU..."
          />
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">SKU</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tên sản phẩm</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Danh mục</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Giá vốn</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Giá bán</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tồn kho</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-mono text-gray-600">{product.sku}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{product.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{product.category?.name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{formatCurrency(product.cost_price)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-blue-600">{formatCurrency(product.selling_price)}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className="font-medium">{product.quantity_on_hand}</span>
                      <span className="text-gray-500 ml-1">{product.unit}</span>
                    </td>
                    <td className="px-4 py-3">{getStockStatus(product)}</td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      {search ? 'Không tìm thấy sản phẩm' : 'Chưa có sản phẩm nào'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-4 text-sm text-gray-500">
          Hiển thị {filteredProducts.length} / {products.length} sản phẩm
        </div>
      </main>
    </div>
  );
}