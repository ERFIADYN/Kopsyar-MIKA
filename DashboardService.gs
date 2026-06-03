// ============================================================
// Services/DashboardService.gs — Dashboard KPI & Charts
// Koperasi ERP System
// ============================================================

const DashboardService = {

  /**
   * Returns all KPI card values for the executive dashboard.
   */
  getKPIs() {
    const ss = getSpreadsheet();

    // ── Total Members ─────────────────────────────────────────
    const masterSheet = ss.getSheetByName(CONFIG.SHEETS.MASTER);
    const members = masterSheet.getDataRange().getValues().slice(1);
    const totalMembers  = members.filter(r => r[4] === 'Active').length;

    // ── Total Savings ─────────────────────────────────────────
    const simpananSheet = ss.getSheetByName(CONFIG.SHEETS.SIMPANAN);
    const simpanan = simpananSheet.getDataRange().getValues().slice(1);
    const totalSavings = simpanan.reduce((sum, r) => sum + (Number(r[4]) || 0), 0);

    // ── Active Loans ──────────────────────────────────────────
    const pinjamanSheet = ss.getSheetByName(CONFIG.SHEETS.PINJAMAN);
    const pinjaman = pinjamanSheet.getDataRange().getValues().slice(1);
    const activeLoans = pinjaman.filter(r => r[10] === CONFIG.LOAN_STATUS.ACTIVE);
    const totalActiveLoanCount = activeLoans.length;
    const outstandingFinancing = activeLoans.reduce((sum, r) => sum + (Number(r[8]) || 0), 0);

    // ── Overdue Installments ──────────────────────────────────
    const angsuranSheet = ss.getSheetByName(CONFIG.SHEETS.ANGSURAN);
    const angsuran = angsuranSheet.getDataRange().getValues().slice(1);
    const todayStr = today();
    const overdueInstallments = angsuran.filter(r =>
      r[6] === CONFIG.INSTALLMENT_STATUS.PENDING &&
      r[3] && Utilities.formatDate(new Date(r[3]), CONFIG.TIMEZONE, 'yyyy-MM-dd') < todayStr
    ).length;

    // ── Cash Position ─────────────────────────────────────────
    const kasSheet = ss.getSheetByName(CONFIG.SHEETS.KAS);
    const kas = kasSheet.getDataRange().getValues().slice(1);
    let cashIn = 0, cashOut = 0;
    const thisMonth = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM');

    kas.forEach(r => {
      const rowMonth = r[1] ? Utilities.formatDate(new Date(r[1]), CONFIG.TIMEZONE, 'yyyy-MM') : '';
      if (r[3] === 'Masuk')  cashIn  += Number(r[4]) || 0;
      if (r[3] === 'Keluar') cashOut += Number(r[4]) || 0;
    });
    const cashPosition = cashIn - cashOut;

    // ── Monthly revenue/expenses ──────────────────────────────
    let monthlyRevenue = 0, monthlyExpenses = 0;
    kas.forEach(r => {
      const rowMonth = r[1] ? Utilities.formatDate(new Date(r[1]), CONFIG.TIMEZONE, 'yyyy-MM') : '';
      if (rowMonth === thisMonth) {
        if (r[3] === 'Masuk')  monthlyRevenue  += Number(r[4]) || 0;
        if (r[3] === 'Keluar') monthlyExpenses += Number(r[4]) || 0;
      }
    });

    return {
      totalMembers,
      totalSavings,
      activeLoans: totalActiveLoanCount,
      cashPosition,
      monthlyRevenue,
      monthlyExpenses,
      outstandingFinancing,
      overdueInstallments,
    };
  },

  /**
   * Returns chart data for the dashboard.
   */
  getChartData() {
    return {
      savingsTrend:      this._getSavingsTrend(),
      loanDistribution:  this._getLoanDistribution(),
      monthlyCashflow:   this._getMonthlyCashflow(),
      shuProjection:     this._getSHUProjection(),
    };
  },

  _getSavingsTrend() {
    const sheet = getSheet(CONFIG.SHEETS.SIMPANAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    const byMonth = {};

    rows.forEach(r => {
      if (!r[1]) return;
      const m = Utilities.formatDate(new Date(r[1]), CONFIG.TIMEZONE, 'MMM yyyy');
      byMonth[m] = (byMonth[m] || 0) + (Number(r[4]) || 0);
    });

    // Last 6 months
    const labels = Object.keys(byMonth).slice(-6);
    const values = labels.map(l => byMonth[l]);
    return { labels, values };
  },

  _getLoanDistribution() {
    const sheet = getSheet(CONFIG.SHEETS.PINJAMAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    const dist = {};

    rows.forEach(r => {
      const akad = r[4] || 'Other';
      dist[akad] = (dist[akad] || 0) + (Number(r[6]) || 0);
    });

    return {
      labels: Object.keys(dist),
      values: Object.values(dist),
    };
  },

  _getMonthlyCashflow() {
    const sheet  = getSheet(CONFIG.SHEETS.KAS);
    const rows   = sheet.getDataRange().getValues().slice(1);
    const months = {};

    rows.forEach(r => {
      if (!r[1]) return;
      const m = Utilities.formatDate(new Date(r[1]), CONFIG.TIMEZONE, 'MMM yyyy');
      if (!months[m]) months[m] = { masuk: 0, keluar: 0 };
      if (r[3] === 'Masuk')  months[m].masuk  += Number(r[4]) || 0;
      if (r[3] === 'Keluar') months[m].keluar += Number(r[4]) || 0;
    });

    const labels  = Object.keys(months).slice(-6);
    const masuk   = labels.map(l => months[l].masuk);
    const keluar  = labels.map(l => months[l].keluar);
    return { labels, masuk, keluar };
  },

  _getSHUProjection() {
    const sheet = getSheet(CONFIG.SHEETS.SHU);
    const rows  = sheet.getDataRange().getValues().slice(1);

    return {
      labels: rows.slice(0, 10).map(r => r[0]),
      values: rows.slice(0, 10).map(r => Number(r[3]) || 0),
    };
  },
};
