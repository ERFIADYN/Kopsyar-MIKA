// ============================================================
// Code.gs — Main Router & Web App Entry Point
// Koperasi ERP System
// ============================================================

/**
 * Serves the main HTML dashboard.
 * Deployed as a Google Apps Script Web App.
 */
function doGet(e) {
  const page = e.parameter.page || 'dashboard';
  const user = getCurrentUser();

  if (!user) {
    return HtmlService.createHtmlOutputFromFile('Views/login')
      .setTitle(CONFIG.APP_NAME)
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  const template = HtmlService.createTemplateFromFile('Views/index');
  template.page    = page;
  template.user    = JSON.stringify(user);
  template.appName = CONFIG.APP_NAME;

  return template.evaluate()
    .setTitle(CONFIG.APP_NAME + ' — ' + capitalizeFirst(page))
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Handles all API POST requests from the frontend.
 * Routes to the appropriate service based on `action`.
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const { action, data } = payload;
    const user = getCurrentUser();

    if (!user) {
      return jsonResponse({ success: false, error: 'Unauthorized' });
    }

    // Route to service
    const result = routeAction(action, data, user);
    return jsonResponse({ success: true, data: result });

  } catch (err) {
    Logger.log('doPost error: ' + err.message);
    return jsonResponse({ success: false, error: err.message });
  }
}

/**
 * Central action router.
 */
function routeAction(action, data, user) {
  switch (action) {
    // Dashboard
    case 'getDashboardKPIs':       return DashboardService.getKPIs();
    case 'getDashboardCharts':     return DashboardService.getChartData();

    // Members
    case 'getMembers':             return MemberService.getAll();
    case 'getMember':              return MemberService.getById(data.id);
    case 'createMember':           return MemberService.create(data, user);
    case 'updateMember':           return MemberService.update(data, user);
    case 'disableMember':          return MemberService.disable(data.id, user);

    // Savings
    case 'getSavings':             return SavingsService.getAll(data);
    case 'getMemberSavings':       return SavingsService.getByMember(data.id);
    case 'createSavings':          return SavingsService.create(data, user);
    case 'getSavingsLedger':       return SavingsService.getLedger(data);

    // Loans
    case 'getLoans':               return LoanService.getAll(data);
    case 'getLoan':                return LoanService.getById(data.id);
    case 'createLoan':             return LoanService.create(data, user);
    case 'approveLoan':            return LoanService.approve(data.id, user);
    case 'rejectLoan':             return LoanService.reject(data.id, data.reason, user);
    case 'disburseLoan':           return LoanService.disburse(data.id, user);

    // Installments
    case 'getInstallments':        return InstallmentService.getAll(data);
    case 'payInstallment':         return InstallmentService.pay(data, user);
    case 'getOverdue':             return InstallmentService.getOverdue();

    // Cash
    case 'getCashEntries':         return CashService.getAll(data);
    case 'createCashEntry':        return CashService.create(data, user);
    case 'getDailyCash':           return CashService.getDailySummary(data.date);
    case 'getMonthlyCash':         return CashService.getMonthlySummary(data.month, data.year);

    // SHU
    case 'calculateSHU':           return SHUService.calculate(data.year, user);
    case 'getSHU':                 return SHUService.getAll();

    // Audit
    case 'getAuditLog':            return AuditService.getAll(data);

    // Reports
    case 'getIncomeStatement':     return AccountingService.getIncomeStatement(data);
    case 'getBalanceSheet':        return AccountingService.getBalanceSheet(data);
    case 'getTrialBalance':        return AccountingService.getTrialBalance(data);

    default:
      throw new Error('Unknown action: ' + action);
  }
}

// ─── Utilities ───────────────────────────────────────────────

/**
 * Returns the currently logged-in user from the USERS sheet.
 */
function getCurrentUser() {
  const email = Session.getActiveUser().getEmail();
  if (!email) return null;

  try {
    const sheet = getSheet(CONFIG.SHEETS.USERS);
    const data  = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] === email && data[i][2] === 'Active') {
        return { email: data[i][0], role: data[i][1], status: data[i][2] };
      }
    }
  } catch (e) {
    Logger.log('getCurrentUser error: ' + e.message);
  }
  return null;
}

/**
 * Wraps a result object as a JSON ContentService response.
 */
function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Includes a partial HTML file (for templating).
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function capitalizeFirst(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
