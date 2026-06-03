// ============================================================
// Config.gs — Global Configuration
// Koperasi ERP System
// ============================================================

const CONFIG = {
  // Replace with your actual Spreadsheet ID
  SPREADSHEET_ID: 'YOUR_SPREADSHEET_ID_HERE',

  // Sheet names (must match exactly)
  SHEETS: {
    MASTER:    'MASTER',
    SIMPANAN:  'SIMPANAN',
    PINJAMAN:  'PINJAMAN',
    ANGSURAN:  'ANGSURAN',
    KAS:       'KAS',
    SHU:       'SHU',
    USERS:     'USERS',
    AUDIT_LOG: 'AUDIT_LOG',
  },

  // Roles
  ROLES: {
    ADMIN:    'Admin',
    MANAGER:  'Manager',
    CASHIER:  'Cashier',
    MEMBER:   'Member',
  },

  // Loan statuses
  LOAN_STATUS: {
    PENDING:   'Pending',
    APPROVED:  'Approved',
    ACTIVE:    'Active',
    SETTLED:   'Settled',
    REJECTED:  'Rejected',
  },

  // Savings types
  SAVINGS_TYPES: {
    POKOK:    'Simpanan Pokok',
    WAJIB:    'Simpanan Wajib',
    SUKARELA: 'Simpanan Sukarela',
  },

  // Installment statuses
  INSTALLMENT_STATUS: {
    PENDING:    'Belum Bayar',
    PAID:       'Lunas',
    OVERDUE:    'Terlambat',
  },

  // SHU distribution ratios (total must = 1.0)
  SHU: {
    JASA_MODAL:      0.30,
    JASA_USAHA:      0.40,
    CADANGAN:        0.15,
    DANA_SOSIAL:     0.05,
    DANA_PENGURUS:   0.10,
  },

  // System settings
  APP_NAME:    'Koperasi ERP',
  APP_VERSION: '1.0.0',
  TIMEZONE:    'Asia/Jakarta',
  CURRENCY:    'IDR',
};

/**
 * Returns the active Spreadsheet object.
 */
function getSpreadsheet() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

/**
 * Returns a specific sheet by name.
 * @param {string} sheetName
 */
function getSheet(sheetName) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet not found: ${sheetName}`);
  return sheet;
}

/**
 * Returns today's date string in YYYY-MM-DD format.
 */
function today() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Returns current datetime string.
 */
function now() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * Generates a unique ID with a prefix.
 * @param {string} prefix
 */
function generateId(prefix) {
  const ts = new Date().getTime().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

/**
 * Formats a number as IDR currency string.
 * @param {number} amount
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}
