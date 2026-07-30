'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface Template {
  id: string;
  name: string;
  slug: string;
  industry_type: string;
  description: string;
  default_categories: string[];
  usage_count: number;
  sheet_column_mapping: Record<string, string>;
}

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchTemplates();
  }, [router]);

  const fetchTemplates = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      const response = await fetch(`${apiUrl}/templates`);
      if (response.ok) {
        const data = await response.json();
        setTemplates(data.data || data);
      }
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyTemplate = async () => {
    if (!selectedTemplate) return;
    
    setApplying(true);
    try {
      const token = localStorage.getItem('auth_token');
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787/api';
      
      const response = await fetch(`${apiUrl}/organizations/${user.organization_id}/apply-template`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ template_slug: selectedTemplate.slug }),
      });

      if (response.ok) {
        alert(`Đã áp dụng template "${selectedTemplate.name}" thành công!`);
        setSelectedTemplate(null);
        fetchTemplates();
      } else {
        alert('Có lỗi xảy ra khi áp dụng template');
      }
    } catch (error) {
      console.error('Failed to apply template:', error);
      alert('Có lỗi xảy ra');
    } finally {
      setApplying(false);
    }
  };

  const getIndustryIcon = (type: string) => {
    const icons: Record<string, string> = {
      RETAIL: '🛍️',
      FNB: '🍕',
      FASHION: '👗',
      ELECTRONICS: '📱',
      WAREHOUSE: '🏭',
    };
    return icons[type] || '📋';
  };

  const getIndustryLabel = (type: string) => {
    const labels: Record<string, string> = {
      RETAIL: 'Bán lẻ',
      FNB: 'Nhà hàng / F&B',
      FASHION: 'Thời trang',
      ELECTRONICS: 'Điện tử',
      WAREHOUSE: 'Kho tổng',
    };
    return labels[type] || type;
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
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <a href="/dashboard" className="text-green-600 hover:text-green-700">← Back</a>
          <h1 className="text-xl font-bold text-gray-800">📋 Template Ngành Nghề</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Info */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-green-700">
            <strong>💡 Mẹo:</strong> Chọn template phù hợp với ngành nghề của bạn để tự động thiết lập 
            danh mục, đơn vị tính và cấu hình Google Sheets mặc định.
          </p>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <div
              key={template.id}
              className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="text-4xl">{getIndustryIcon(template.industry_type)}</div>
                <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">
                  {getIndustryLabel(template.industry_type)}
                </span>
              </div>

              <h3 className="font-semibold text-gray-800 mb-1">{template.name}</h3>
              <p className="text-sm text-gray-500 mb-4 line-clamp-2">
                {template.description || 'Template có sẵn'}
              </p>

              {/* Categories Preview */}
              <div className="mb-4">
                <p className="text-xs text-gray-500 mb-1">Danh mục mặc định:</p>
                <div className="flex flex-wrap gap-1">
                  {(template.default_categories || []).slice(0, 4).map((cat, i) => (
                    <span key={i} className="px-2 py-0.5 text-xs bg-green-50 text-green-700 rounded">
                      {cat}
                    </span>
                  ))}
                  {(template.default_categories || []).length > 4 && (
                    <span className="px-2 py-0.5 text-xs text-gray-500">
                      +{(template.default_categories || []).length - 4}
                    </span>
                  )}
                </div>
              </div>

              {/* Usage Count */}
              <div className="text-xs text-gray-400 mb-4">
                {template.usage_count || 0} lượt sử dụng
              </div>

              <button
                onClick={() => setSelectedTemplate(template)}
                className="w-full py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium"
              >
                Áp dụng
              </button>
            </div>
          ))}
        </div>

        {templates.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            Chưa có template nào
          </div>
        )}
      </main>

      {/* Apply Confirmation Modal */}
      {selectedTemplate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              Xác nhận áp dụng template
            </h3>
            <p className="text-gray-600 mb-4">
              Bạn có muốn áp dụng template <strong>"{selectedTemplate.name}"</strong>? 
              Điều này sẽ tạo các danh mục mặc định cho tổ chức của bạn.
            </p>
            
            <div className="bg-gray-50 rounded-md p-3 mb-4">
              <p className="text-sm text-gray-600 mb-1">Danh mục sẽ được tạo:</p>
              <div className="flex flex-wrap gap-1">
                {(selectedTemplate.default_categories || []).map((cat, i) => (
                  <span key={i} className="px-2 py-0.5 text-xs bg-white border rounded">
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setSelectedTemplate(null)}
                className="flex-1 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                onClick={handleApplyTemplate}
                disabled={applying}
                className="flex-1 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                {applying ? 'Đang áp dụng...' : 'Áp dụng'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}