-- =====================================================
-- SEED DATA
-- =====================================================

-- Demo Organization
INSERT OR IGNORE INTO organizations (id, name, slug, industry_type, subscription_plan, max_products, max_users)
VALUES ('org-demo-001', 'Demo Store', 'demo-store', 'RETAIL', 'FREE', 50, 5);

-- Demo User (will be linked via Cloudflare Access)
INSERT OR IGNORE INTO users (id, organization_id, email, full_name, role)
VALUES ('user-demo-001', 'org-demo-001', 'admin@demo.com', 'Admin User', 'OWNER');

-- Default Warehouse
INSERT OR IGNORE INTO warehouses (id, organization_id, name, code, is_default)
VALUES ('wh-demo-001', 'org-demo-001', 'Kho chính', 'KHO-01', 1);

-- Inventory Templates
INSERT OR IGNORE INTO inventory_templates (id, name, slug, industry_type, description, default_categories, default_units, sheet_column_mapping) VALUES
('tpl-001', 'Bán lẻ - Retail', 'retail-basic', 'RETAIL', 'Template cơ bản cho cửa hàng bán lẻ',
 '["Quần áo", "Giày dép", "Phụ kiện", "Mỹ phẩm", "Thực phẩm"]',
 '["PCS", "BOX", "SET"]',
 '{"sku": "A", "name": "B", "category": "C", "cost_price": "D", "selling_price": "E", "quantity": "F", "unit": "G"}'),

('tpl-002', 'F&B - Nhà hàng/Quán', 'fnb-basic', 'FNB', 'Template cho nhà hàng, quán cà phê, trà sữa',
 '["Nguyên liệu", "Đồ uống", "Thức ăn", "Topping", "Dụng cụ"]',
 '["KG", "L", "G", "ML", "PCS", "PACK"]',
 '{"sku": "A", "name": "B", "category": "C", "unit": "D", "cost_price": "E", "quantity": "F", "min_stock": "G"}'),

('tpl-003', 'Thời trang - Fashion', 'fashion-basic', 'FASHION', 'Template cho cửa hàng thời trang',
 '["Áo", "Quần", "Váy", "Giày", "Túi xách", "Phụ kiện"]',
 '["PCS"]',
 '{"sku": "A", "name": "B", "category": "C", "size": "D", "color": "E", "cost_price": "F", "selling_price": "G", "quantity": "H"}'),

('tpl-004', 'Điện tử - Electronics', 'electronics-basic', 'ELECTRONICS', 'Template cho cửa hàng điện tử',
 '["Điện thoại", "Laptop", "Phụ kiện", "Tai nghe", "Sạc", "Cáp"]',
 '["PCS", "BOX"]',
 '{"sku": "A", "name": "B", "category": "C", "brand": "D", "cost_price": "E", "selling_price": "F", "quantity": "G"}'),

('tpl-005', 'Kho tổng - General Warehouse', 'warehouse-general', 'WAREHOUSE', 'Template cho kho hàng tổng hợp',
 '["Hàng nhập", "Hàng xuất", "Hàng tồn", "Hàng lỗi"]',
 '["PCS", "BOX", "PALLET", "KG"]',
 '{"sku": "A", "name": "B", "category": "C", "location": "D", "quantity": "E", "unit": "F"}');