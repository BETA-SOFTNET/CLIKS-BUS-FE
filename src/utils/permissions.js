export const PERMISSIONS = {
  // 0. DASHBOARD
  DASHBOARD: 50,

  // 1. FINANCE
  FINANCE_ALL: 100,
  FIN_ACC_ALL: 110,
  FIN_ACC_PL: 111,
  FIN_ACC_BALANCE_SHEET: 112,
  FIN_ACC_REC_PAY: 113,
  FIN_ACC_EXPENSES: 114,
  FIN_ACC_CASH_BANK: 115,
  FIN_EXP_ALL: 120,
  FIN_EXP_REGISTRY_ITC: 121,
  FIN_EXP_RECURRING: 122,
  FIN_EXP_DEPT_BUDGETS: 123,
  FIN_EXP_STAFF_REIMBURSE: 124,
  FIN_TAX_ALL: 130,
  FIN_TAX_GSTR1: 131,
  FIN_TAX_GSTR2: 132,
  FIN_TAX_GSTR3B: 133,
  FIN_TAX_GSTR9: 134,
  FIN_TAX_EINVOICE: 135,
  FIN_TAX_EWAY: 136,
  FIN_FITTECH: 140,
  FIN_FINTECH: 140,
  FIN_AUDIT_CENTER: 140,

  // 2. SALES
  SALES_ALL: 200,
  SALES_SEC_ALL: 210,
  SALES_INVOICE: 211,
  SALES_ORDERS_LIST: 212,
  SALES_RETURNS: 213,
  SALES_WARRANTY_CLAIMS: 214,
  GENERATE_INVOICE_ONLY: 215, // STRICT CONTROL: Generate Invoice Only, No Other Access
  SALES_CUST_ALL: 220,
  SALES_CUST_LIST: 221,
  SALES_CUST_AGING_REPORTS: 222,
  SALES_CUST_POINTS_RULES: 223,

  // 3. PURCHASES
  PURCHASES_ALL: 300,
  PUR_SEC_ALL: 310,
  PUR_INVOICE: 311,
  PUR_ORDERS_PO: 312,
  PUR_BILLS_INVOICES: 313,
  PUR_RETURNS: 314,
  PUR_SUPP_ALL: 320,
  PUR_SUPP_LIST: 321,
  PUR_SUPP_LEDGER: 322,
  PUR_SUPP_AGING_REMINDERS: 323,

  // 4. INVENTORY
  INVENTORY_ALL: 400,
  INV_SEC_ALL: 410,
  INV_PRODUCTS: 411,
  INV_STOCK: 412,
  INV_STOCK_REGISTRY: 413,
  INV_INWARD_OUTWARD: 414,
  INV_TRANSFERS: 415,
  INV_BATCHES_EXPIRY: 416,
  INV_WH_ALL: 420,
  INV_WH_GODOWNS: 421,
  INV_WH_STOCK_REGISTRY: 422,
  INV_WH_GOODS_LOGS: 423,
  INV_WH_INTER_TRANSFERS: 424,

  // 5. HR
  HR_ALL: 500,
  HR_STAFF_ALL: 510,
  HR_STAFF_PROFILES: 511,
  HR_STAFF_LEAVE_ROSTERS: 512,
  HR_STAFF_APPRAISALS: 513,
  HR_STAFF_REIMBURSEMENTS: 514,
  HR_ATT_ALL: 520,
  HR_ATT_TODAY_LOGS: 521,
  HR_ATT_HISTORY_LEDGERS: 522,
  HR_ATT_SHIFT_CONFIGS: 523,
  HR_ATT_GPS_FENCING: 524,
  HR_ATT_CORRECTION_VERIFY: 525,
  HR_ATT_CALENDAR: 526,
  HR_PAY_ALL: 530,
  HR_PAY_MONTHLY_REGISTER: 531,
  HR_PAY_SALARY_STRUCTURES: 532,
  HR_PAY_COMPLIANCE: 533,
  HR_PAY_LOANS_ADVANCES: 534,

  // 6 - 9. OTHERS
  POS_BILLING: 600,
  REPORTS: 700,
  BARCODE_GEN: 800,
  MARKETING: 900,

  // 10. MANUFACTURING
  MANUFACTURING_ALL: 1000,
  MFG_DASHBOARD: 1010,
  MFG_BOM: 1020,
  MFG_ORDERS: 1030,
  MFG_CONSUMPTION: 1040,
  MFG_COMPLETION: 1050,
  MFG_REPORTS: 1060,

  // 11. SIMPLE BILLING
  SIMPLE_BILLING: 1100
};

export function isInvoiceOnlyUser(user) {
  if (!user) return false;
  const isSubId = user.is_sub_id === true || user.role === 'sub_id' || user.role === 'SUB_ID';
  if (!isSubId) return false;
  if (!user.permissions || !Array.isArray(user.permissions)) return false;

  const perms = user.permissions.map(Number);
  return perms.includes(PERMISSIONS.GENERATE_INVOICE_ONLY);
}

export function hasAccess(user, featureId) {
  // Full access for parents or users without a permissions array
  const isSubId = user && (user.is_sub_id === true || user.role === 'sub_id' || user.role === 'SUB_ID');
  if (!isSubId) return true;
  if (!user.permissions || !Array.isArray(user.permissions)) return true;

  const perms = user.permissions.map(Number);
  
  // STRICT INVOICE-ONLY USER RESTRICTION
  // If the user has GENERATE_INVOICE_ONLY, they strictly ONLY have access to invoice generation and nothing else.
  if (perms.includes(PERMISSIONS.GENERATE_INVOICE_ONLY)) {
    return featureId === PERMISSIONS.GENERATE_INVOICE_ONLY || featureId === PERMISSIONS.SALES_INVOICE;
  }

  // 1. Check specific exact match (e.g. 50, 211, 1100)
  if (perms.includes(featureId)) return true;
  if (featureId === PERMISSIONS.DASHBOARD) return false;
  
  // 2. User has a parent permission granting access to this child feature
  const subModuleId = Math.floor(featureId / 10) * 10; 
  if (subModuleId !== featureId && perms.includes(subModuleId)) return true;
  
  const moduleId = Math.floor(featureId / 100) * 100;
  if (moduleId !== featureId && perms.includes(moduleId)) return true;

  // 3. The feature being checked is a parent module/sub-module, and the user has a child permission within it
  if (featureId % 100 === 0) {
    // Parent module check (e.g. 100, 200). Allow if user has ANY child permission under this parent
    if (perms.some(p => p !== PERMISSIONS.GENERATE_INVOICE_ONLY && Math.floor(p / 100) * 100 === featureId)) return true;
  } else if (featureId % 10 === 0) {
    // Sub-module check (e.g. 110, 210). Allow if user has ANY child permission under this sub-module
    if (perms.some(p => p !== PERMISSIONS.GENERATE_INVOICE_ONLY && Math.floor(p / 10) * 10 === featureId)) return true;
  }

  return false;
}
