# InvenTrack 📦

**Platform Quản Lý Hàng Tồn Kho Đa Ngành - AI-Powered**

InvenTrack là giải pháp quản lý kho hàng toàn diện với AI phân tích thông minh, hỗ trợ Google Sheets sync và template tùy chỉnh cho mọi loại hình doanh nghiệp: bán lẻ, F&B, thời trang, điện tử, kho tổng hợp.

> *Merge từ Factory-Data-Automation-v-AI-Reporting-Platform: KPI Engine, AI Reporting, Alert System*

---

## 🌟 Tính Năng Nổi Bật

### 📊 Quản Lý Kho Hàng Đa Chiều
- **Multi-warehouse**: Quản lý nhiều kho hàng cùng lúc
- **Multi-tenant**: Mỗi tổ chức có không gian dữ liệu riêng biệt
- **Product Variants**: Hỗ trợ biến thể sản phẩm (size, màu, ...)
- **Batch/Lot Tracking**: Quản lý lô hàng, hạn sử dụng (FEFO)
- **Stock Movements**: Lịch sử nhập/xuất/chuyển kho đầy đủ

### 🔄 Đồng Bộ Google Sheets
- **Push từ Google Sheets**: Đồng bộ dữ liệu từ Sheet về kho
- **Pull lên Google Sheets**: Xuất dữ liệu kho lên Sheet
- **Bidirectional Sync**: Đồng bộ 2 chiều tự động
- **Custom Column Mapping**: Ánh xạ cột tùy chỉnh
- **Auto-sync**: Lên lịch đồng bộ tự động (hourly/daily/weekly)

### 📋 Template Ngành Nghề
- **Bán lẻ (Retail)**: Template cho cửa hàng retail
- **F&B**: Template cho nhà hàng, quán cà phê, trà sữa
- **Thời trang (Fashion)**: Template cho cửa hàng quần áo, giày dép
- **Điện tử (Electronics)**: Template cho cửa hàng điện tử
- **Kho tổng (Warehouse)**: Template cho kho hàng tổng hợp

### 🤖 AI-Powered Analytics (Merged from Factory-Data-Automation)
- **KPI Engine**: Tính toán 7+ KPI tồn kho (health score, turnover rate, days of inventory...)
- **Smart Alerts**: Cảnh báo tự động (hết hàng, sắp hết hạn, dead stock...)
- **AI Reports**: Báo cáo phân tích với vấn đề, đề xuất, rủi ro
- **AI Chat**: Hỏi đáp về tồn kho bằng ngôn ngữ tự nhiên

### 📱 Đa Nền Tảng
- **Web App**: Next.js 14 responsive trên mọi thiết bị
- **iOS App**: React Native (Expo) native iOS
- **Real-time**: Cập nhật tồn kho tức thì

---

## 🏗️ Kiến Trúc Dự Án

```
InvenTrack/
├── supabase/                    # Database migrations
│   └── migrations/
│       ├── 20260726000000_init.sql           # Legacy schema
│       └── 20260728000000_inventory_platform.sql  # New platform schema
├── backend/                     # NestJS API Server
│   └── src/
│       ├── auth/               # Authentication (JWT)
│       ├── organizations/      # Multi-tenant org management
│       ├── users/              # User management with roles
│       ├── warehouses/         # Warehouse management
│       ├── products/           # Products & variants
│       ├── categories/         # Product categories
│       ├── suppliers/          # Supplier management
│       ├── inventory/          # Stock movements & adjustments
│       ├── purchase-orders/    # Purchase order management
│       ├── sales-orders/       # Sales order management
│       ├── templates/          # Inventory templates
│       ├── sync/               # Google Sheets sync
│       ├── notifications/      # Push notifications
│       ├── reports/            # Analytics & reports
│       ├── audit-logs/         # Audit trail
│       └── supabase/           # Supabase client
├── web/                         # Next.js Web App
│   └── src/
│       ├── app/                # Pages (dashboard, products, orders...)
│       ├── components/         # Reusable UI components
│       ├── hooks/              # Custom React hooks
│       ├── lib/                # Utilities
│       └── stores/             # State management
├── mobile/                      # React Native iOS App
│   └── src/
│       ├── screens/            # App screens
│       ├── components/         # Mobile components
│       ├── api/                # API client
│       └── navigation/         # Navigation
└── shared/                      # Shared types & constants
```

---

## 🗄️ Database Schema (18 tables)

| Table | Description |
|---|---|
| `organizations` | Multi-tenant organizations |
| `users` | Users with roles (OWNER, ADMIN, MANAGER, STAFF) |
| `warehouses` | Kho hàng (multi-warehouse) |
| `categories` | Danh mục sản phẩm (hierarchical) |
| `products` | Sản phẩm với tồn kho, giá, variants |
| `product_variants` | Biến thể sản phẩm (size, color) |
| `suppliers` | Nhà cung cấp |
| `stock_movements` | Lịch sử nhập/xuất/điều chỉnh kho |
| `stock_batches` | Lô hàng với hạn sử dụng |
| `purchase_orders` | Đơn mua hàng |
| `purchase_order_items` | Chi tiết đơn mua |
| `sales_orders` | Đơn bán hàng |
| `sales_order_items` | Chi tiết đơn bán |
| `inventory_templates` | Template ngành nghề |
| `sheet_sync_configs` | Cấu hình Google Sheets sync |
| `sync_logs` | Lịch sử đồng bộ |
| `audit_logs` | Nhật ký kiểm toán |
| `notifications` | Thông báo |

---

## 🖥️ API Endpoints

### Auth & Organizations
```
POST   /auth/register          # Đăng ký + tạo organization
POST   /auth/login             # Đăng nhập → JWT
GET    /auth/profile           # Thông tin user + org
POST   /auth/switch-org        # Chuyển đổi organization
```

### Products & Inventory
```
GET    /products               # Danh sách sản phẩm
POST   /products               # Tạo sản phẩm
PUT    /products/:id           # Cập nhật sản phẩm
DELETE /products/:id           # Xóa sản phẩm
POST   /products/import        # Import từ Google Sheets
GET    /products/low-stock     # Sản phẩm sắp hết hàng

GET    /inventory/movements    # Lịch sử nhập/xuất
POST   /inventory/movements    # Tạo phiếu nhập/xuất
POST   /inventory/adjustment   # Điều chỉnh tồn kho
POST   /inventory/transfer     # Chuyển kho
```

### Warehouses
```
GET    /warehouses             # Danh sách kho
POST   /warehouses             # Tạo kho mới
PUT    /warehouses/:id         # Cập nhật kho
DELETE /warehouses/:id         # Xóa kho
```

### Purchase Orders
```
GET    /purchase-orders        # Danh sách đơn mua
POST   /purchase-orders        # Tạo đơn mua
PATCH  /purchase-orders/:id    # Cập nhật trạng thái
POST   /purchase-orders/:id/receive  # Nhận hàng
```

### Sales Orders
```
GET    /sales-orders           # Danh sách đơn bán
POST   /sales-orders           # Tạo đơn bán
PATCH  /sales-orders/:id       # Cập nhật trạng thái
```

### Google Sheets Sync
```
POST   /sync/push              # Push từ Google Sheets
POST   /sync/pull              # Pull lên Google Sheets
GET    /sync/status            # Trạng thái sync
GET    /sync/logs              # Lịch sử sync
PUT    /sync/config            # Cập nhật cấu hình sync
```

### Templates
```
GET    /templates              # Danh sách template
GET    /templates/:slug        # Chi tiết template
POST   /templates/apply        # Áp dụng template cho org
```

### Reports & Dashboard
```
GET    /reports/dashboard      # Tổng quan tồn kho
GET    /reports/inventory      # Báo cáo tồn kho
GET    /reports/movements      # Báo cáo nhập xuất
GET    /reports/valuation      # Định giá tồn kho
```

### AI & Analytics (New!)
```
GET    /ai/kpis                # KPI summary (health score, turnover...)
GET    /ai/alerts              # Smart alerts (hết hàng, hết hạn, dead stock)
POST   /ai/report              # Tạo báo cáo AI (problems, recommendations, risks)
POST   /ai/chat                # AI Chat - hỏi về tồn kho
```

---

## 🚀 Tech Stack

| Component | Technology |
|---|---|
| **Database** | Supabase (PostgreSQL) |
| **Backend** | NestJS + TypeScript |
| **Web** | Next.js 14 + Tailwind + shadcn/ui |
| **Mobile** | React Native (Expo) |
| **Auth** | JWT + RBAC |
| **Real-time** | Supabase Realtime |
| **Charts** | Recharts |
| **Export** | ExcelJS, PDF |

---

## 📱 Màn Hình Ứng Dụng

### Web App
- **Dashboard**: Tổng quan tồn kho, cảnh báo hết hàng
- **Products**: Quản lý sản phẩm, variants, barcode
- **Inventory**: Nhập/xuất kho, kiểm kê
- **Warehouses**: Quản lý đa kho
- **Purchase Orders**: Đơn mua hàng
- **Sales Orders**: Đơn bán hàng
- **Suppliers**: Quản lý NCC
- **Reports**: Báo cáo, biểu đồ
- **Settings**: Cấu hình sync, template

### Mobile App (iOS)
- **Dashboard**: Xem nhanh tồn kho
- **Scan**: Quét barcode/QR nhập xuất
- **Products**: Tìm kiếm, xem sản phẩm
- **Stock Take**: Kiểm kê bằng mobile
- **Notifications**: Nhận cảnh báo hết hàng

---

## 🛠️ Cài Đặt & Chạy

### Yêu Cầu
- Node.js >= 18
- npm / yarn
- Supabase project
- (Optional) Google Cloud Service Account cho Sheets API

### 1. Database
```bash
# Apply migrations to Supabase
# Copy nội dung file:
# supabase/migrations/20260728000000_inventory_platform.sql
# Paste vào Supabase SQL Editor → Run
```

### 2. Backend
```bash
cd backend
cp .env.example .env
# Edit .env với Supabase credentials

npm install
npm run start:dev
# API: http://localhost:3001
# Swagger: http://localhost:3001/api
```

### 3. Web App
```bash
cd web
npm install
npm run dev
# Web: http://localhost:3000
```

### 4. Mobile (iOS)
```bash
cd mobile
npm install
npx expo start
# Scan QR với Expo Go hoặc build với EAS
```

---

## 📋 Google Sheets Integration

### Cách hoạt động
1. **Tạo Google Sheet** theo template có sẵn
2. **Connect Sheet** với InvenTrack qua Settings
3. **Map columns** ánh xạ cột Sheet với fields
4. **Sync** Push/Pull dữ liệu

### Template Sheet Columns
| Column | Field | Description |
|---|---|---|
| A | SKU | Mã sản phẩm |
| B | Name | Tên sản phẩm |
| C | Category | Danh mục |
| D | Unit | Đơn vị tính |
| E | Cost Price | Giá vốn |
| F | Selling Price | Giá bán |
| G | Quantity | Số lượng tồn |
| H | Min Stock | Tồn kho tối thiểu |

### Google Apps Script (Optional)
```javascript
// File: docs/google-apps-script.gs
// Auto-sync từ Sheet về InvenTrack khi có thay đổi
```

---

## 🎯 Use Cases

### 1. Cửa Hàng Bán Lẻ
- Quản lý tồn kho nhiều chi nhánh
- Theo dõi doanh thu theo sản phẩm
- Cảnh báo hết hàng tự động

### 2. Quán Cà Phê / Trà Sữa
- Quản lý nguyên liệu (cafe, sữa, đường, topping)
- Theo dõi hạn sử dụng (FEFO)
- Định lượng công thức (BOM)

### 3. Cửa Hàng Thời Trang
- Quản lý biến thể (size, màu)
- Theo dõi tồn theo variant
- Import từ Sheet khi có bộ sưu tập mới

### 4. Kho Hàng Tổng Hợp
- Multi-warehouse management
- Chuyển kho nội bộ
- Kiểm kê định kỳ

---

## 📄 License

MIT

---

## 🤝 Đóng Góp

Mọi đóng góp đều được chào đón! Hãy tạo issue hoặc pull request.

---

## 📞 Hỗ Trợ

- Email: support@inventrack.io
- Docs: https://docs.inventrack.io