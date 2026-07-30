/**
 * Logi Platform - Google Apps Script
 *
 * Đồng bộ dữ liệu từ Google Sheet lên Cloudflare Worker API.
 *
 * Cách dùng:
 * 1. Vào Google Sheet → Extensions → Apps Script
 * 2. Dán toàn bộ code này vào
 * 3. Sửa WORKER_URL và USER_EMAIL bên dưới
 * 4. Deploy và cấp quyền
 * 5. Chạy setupMenu() một lần để tạo menu "Logi Platform"
 * 6. Thiết lập trigger: Edit → Extensions → Apps Script → Triggers → Add Trigger
 *    - Function: onEdit
 *    - Event: On edit
 */

// ========== CẤU HÌNH ==========
var WORKER_URL = 'https://logi-platform.<your-subdomain>.workers.dev/api';
var USER_EMAIL = 'admin@demo.com'; // Email user đã có trong hệ thống
var SHEET_NAME = 'Sheet1'; // Tên sheet, đổi nếu khác
var WAREHOUSE_ID = 'wh-demo-001'; // ID kho mặc định

// ========== HÀM CHÍNH ==========

/**
 * onEdit trigger — tự động chạy khi có chỉnh sửa trong Sheet.
 * Tránh chạy quá thường xuyên (debounce 3s) để không bị quota.
 */
function onEdit(e) {
  // Chỉ xử lý sheet đúng tên
  if (e.source.getSheetName() !== SHEET_NAME) return;

  // Chỉ xử lý nếu sửa trong vùng dữ liệu (cột A-H, từ dòng 2 trở đi)
  var row = e.range.getRow();
  var col = e.range.getColumn();
  if (row < 2 || col < 1 || col > 8) return;

  // Debounce: đợi 3 giây rồi mới đồng bộ
  var lock = LockService.getUserLock();
  if (lock.tryLock(5000)) {
    Utilities.sleep(3000);
    try {
      syncToBackend();
    } finally {
      lock.releaseLock();
    }
  }
}

/**
 * Đọc toàn bộ dữ liệu từ Sheet và gửi lên Worker API.
 * Có thể gọi thủ công qua menu "Logi Platform → Đồng bộ ngay".
 */
function syncToBackend() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Không tìm thấy sheet "' + SHEET_NAME + '"');
    return;
  }

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    SpreadsheetApp.getUi().alert('Sheet không có dữ liệu (cần ít nhất 1 dòng tiêu đề + 1 dòng dữ liệu)');
    return;
  }

  // Dòng 1 là header, bỏ qua
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    // Bỏ qua dòng trống
    if (!row[0] && !row[1]) continue;
    rows.push({
      sku: String(row[0] || '').trim(),
      name: String(row[1] || '').trim(),
      category: String(row[2] || '').trim(),
      unit: String(row[3] || 'cái').trim(),
      cost_price: row[4] ? Number(row[4]) : 0,
      selling_price: row[5] ? Number(row[5]) : 0,
      min_stock_level: row[6] ? Number(row[6]) : 0,
      quantity: row[7] ? Number(row[7]) : 0,
    });
  }

  if (rows.length === 0) {
    SpreadsheetApp.getUi().alert('Không có dòng dữ liệu hợp lệ để đồng bộ');
    return;
  }

  var payload = JSON.stringify({ rows: rows, warehouse_id: WAREHOUSE_ID });
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'X-User-Email': USER_EMAIL,
      'Authorization': 'Bearer ' + USER_EMAIL,
    },
    payload: payload,
    muteHttpExceptions: true,
  };

  try {
    var response = UrlFetchApp.fetch(WORKER_URL + '/sync/push', options);
    var result = JSON.parse(response.getContentText());
    showSyncResult(result);
  } catch (err) {
    SpreadsheetApp.getUi().alert('Lỗi đồng bộ: ' + err.message);
  }
}

/**
 * Pull data từ Worker API về Sheet (đọc dữ liệu hiện tại).
 */
function pullFromBackend() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Không tìm thấy sheet "' + SHEET_NAME + '"');
    return;
  }

  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'X-User-Email': USER_EMAIL,
      'Authorization': 'Bearer ' + USER_EMAIL,
    },
    muteHttpExceptions: true,
  };

  try {
    var response = UrlFetchApp.fetch(WORKER_URL + '/sync/pull', options);
    var result = JSON.parse(response.getContentText());

    if (result.data && result.data.length > 0) {
      // Clear existing data (giữ header)
      var lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.getRange(2, 1, lastRow - 1, 8).clearContent();
      }

      // Write header if empty
      if (sheet.getRange(1, 1).getValue() === '') {
        sheet.getRange(1, 1, 1, 8).setValues([['SKU', 'Tên sản phẩm', 'Danh mục', 'Đơn vị', 'Giá vốn', 'Giá bán', 'Tồn tối thiểu', 'Số lượng']]);
      }

      // Write data
      var rowsToWrite = result.data.map(function(r) {
        return [r.sku, r.name, r.category || '', r.unit || '', r.cost_price || 0, r.selling_price || 0, r.min_stock_level || 0, r.quantity || 0];
      });
      sheet.getRange(2, 1, rowsToWrite.length, 8).setValues(rowsToWrite);
      SpreadsheetApp.getUi().alert('Đã pull ' + rowsToWrite.length + ' sản phẩm từ hệ thống');
    } else {
      SpreadsheetApp.getUi().alert('Không có dữ liệu để pull');
    }
  } catch (err) {
    SpreadsheetApp.getUi().alert('Lỗi pull: ' + err.message);
  }
}

/**
 * Hiển thị kết quả đồng bộ dưới dạng hộp thoại
 */
function showSyncResult(result) {
  var ui = SpreadsheetApp.getUi();
  var msg = '';

  if (result.status === 'completed') {
    msg += '✅ Đồng bộ thành công!\n\n';
  } else {
    msg += '⚠️ Đồng bộ có lỗi!\n\n';
  }

  msg += 'Tổng số dòng: ' + (result.created + result.updated + result.errors) + '\n';
  msg += '✅ Thêm mới: ' + result.created + '\n';
  msg += '📝 Cập nhật: ' + result.updated + '\n';
  msg += '❌ Lỗi: ' + result.errors + '\n';

  if (result.error_details && result.error_details.length > 0) {
    msg += '\nChi tiết lỗi:\n';
    for (var i = 0; i < Math.min(result.error_details.length, 5); i++) {
      msg += '  - ' + result.error_details[i].error + '\n';
    }
  }

  ui.alert('Kết quả đồng bộ', msg, ui.ButtonSet.OK);
}

// ========== MENU TÙY CHỈNH ==========

/**
 * Tạo menu "Logi Platform" trên thanh công cụ Sheet.
 * Chạy hàm này một lần để cài đặt menu.
 */
function setupMenu() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Logi Platform')
    .addItem('🔄 Đồng bộ lên hệ thống', 'syncToBackend')
    .addItem('📥 Pull từ hệ thống', 'pullFromBackend')
    .addSeparator()
    .addItem('⚙️ Kiểm tra kết nối', 'testConnection')
    .addToUi();
}

/**
 * Tự động tạo menu khi mở Sheet (nếu đã deploy)
 */
function onOpen() {
  setupMenu();
}

// ========== TEST HÀM ==========

/**
 * Kiểm tra kết nối đến Worker API
 */
function testConnection() {
  var options = {
    method: 'get',
    headers: {
      'X-User-Email': USER_EMAIL,
    },
    muteHttpExceptions: true,
  };

  try {
    var url = WORKER_URL.replace('/api', '/health');
    var response = UrlFetchApp.fetch(url, options);
    var result = JSON.parse(response.getContentText());
    SpreadsheetApp.getUi().alert('✅ Kết nối thành công!\nStatus: ' + result.status + '\nTime: ' + result.timestamp);
  } catch (err) {
    SpreadsheetApp.getUi().alert('❌ Lỗi kết nối: ' + err.message + '\nKiểm tra lại WORKER_URL');
  }
}

/**
 * Dùng để test: mô phỏng dữ liệu mẫu gửi lên Backend.
 * Chạy thử trong trình soạn thảo Apps Script.
 */
function testSync() {
  var testRows = [
    {
      sku: 'TS01',
      name: 'Trà sữa truyền thống',
      category: 'Trà sữa',
      unit: 'ly',
      cost_price: 15000,
      selling_price: 25000,
      min_stock_level: 10,
      quantity: 50,
    },
    {
      sku: 'TS02',
      name: 'Trà sữa trân châu đường đen',
      category: 'Trà sữa',
      unit: 'ly',
      cost_price: 18000,
      selling_price: 30000,
      min_stock_level: 10,
      quantity: 40,
    },
    {
      sku: 'CF01',
      name: 'Cà phê sữa đá',
      category: 'Cà phê',
      unit: 'ly',
      cost_price: 12000,
      selling_price: 22000,
      min_stock_level: 5,
      quantity: 30,
    },
  ];

  var payload = JSON.stringify({ rows: testRows, warehouse_id: WAREHOUSE_ID });
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'X-User-Email': USER_EMAIL,
      'Authorization': 'Bearer ' + USER_EMAIL,
    },
    payload: payload,
    muteHttpExceptions: true,
  };

  var response = UrlFetchApp.fetch(WORKER_URL + '/sync/push', options);
  Logger.log(response.getContentText());
}