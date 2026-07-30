export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'ADMIN' | 'INVENTORY' | 'SALES';
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category_id?: string;
  base_price: number;
  price_s?: number;
  price_l?: number;
  toppings?: string;
  image_url?: string;
  is_active: boolean;
  categories?: { name: string };
}

export interface Order {
  id: string;
  order_code: string;
  customer_name?: string;
  table_number?: string;
  total_amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  payment_method?: string;
  created_by?: string;
  group_order_id?: string;
  created_at: string;
  users?: { full_name: string };
  order_items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  size?: string;
  sugar_level?: string;
  ice_level?: string;
  topping_details?: string;
  unit_price: number;
  subtotal: number;
  products?: { name: string };
}

export interface Ingredient {
  id: string;
  code: string;
  name: string;
  unit: string;
  current_stock: number;
  min_stock_level: number;
  suppliers?: { name: string };
}

export interface IngredientBatch {
  id: string;
  ingredient_id: string;
  supplier_id?: string;
  batch_code: string;
  quantity: number;
  remaining_quantity: number;
  expiry_date: string;
  received_date: string;
  ingredients?: { name: string };
}

export interface Supplier {
  id: string;
  name: string;
  contact_info?: string;
  address?: string;
}

export interface GroupOrder {
  id: string;
  title: string;
  share_link: string;
  status: 'OPEN' | 'LOCKED' | 'COMPLETED';
  created_by?: string;
  users?: { full_name: string };
  group_order_items?: GroupOrderItem[];
}

export interface GroupOrderItem {
  id: string;
  group_order_id: string;
  customer_name: string;
  product_id: string;
  quantity: number;
  size?: string;
  options?: Record<string, any>;
  price: number;
  subtotal: number;
  notes?: string;
  products?: { name: string };
}

export interface DashboardSummary {
  today: {
    totalOrders: number;
    paidOrders: number;
    revenue: number;
  };
  alerts: {
    lowStock: Ingredient[];
    expiringBatches: IngredientBatch[];
  };
}

export interface RevenueReport {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  orderCount: number;
  orders: Order[];
}

export interface TopProduct {
  id: string;
  name: string;
  sku: string;
  qty: number;
  revenue: number;
  revenuePercent: number;
  cumulativePercent: number;
  abcClass: string;
}

export interface TopProductsReport {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  products: TopProduct[];
}
