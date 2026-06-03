// ============================================================
// Services/LoanService.gs — Loan Management & Approval
// Koperasi ERP System
// ============================================================

const LoanService = {

  COLS: {
    ID:0, ANGGOTA:1, TGL_AKAD:2, TUJUAN:3, AKAD:4, TENOR:5,
    POKOK:6, MARGIN:7, TOTAL:8, ANGSURAN:9, STATUS:10,
  },

  getAll(filter = {}) {
    const sheet = getSheet(CONFIG.SHEETS.PINJAMAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    let loans   = rows.map(r => this._rowToObj(r)).filter(l => l.id);

    if (filter.status)    loans = loans.filter(l => l.status === filter.status);
    if (filter.id_anggota) loans = loans.filter(l => l.id_anggota === filter.id_anggota);

    return loans;
  },

  getById(id) {
    const sheet = getSheet(CONFIG.SHEETS.PINJAMAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    const row   = rows.find(r => r[this.COLS.ID] === id);
    if (!row) throw new Error('Loan not found: ' + id);
    const loan = this._rowToObj(row);

    // Attach installment schedule
    loan.schedule = this._getSchedule(id);
    return loan;
  },

  create(data, user) {
    this._validateLoan(data);
    const sheet = getSheet(CONFIG.SHEETS.PINJAMAN);
    const id    = generateId('PIN');

    // Calculate financials
    const pokok  = Number(data.pokok_pinjaman);
    const margin = Number(data.margin);           // flat rate %
    const tenor  = Number(data.tenor);            // months
    const totalMargin   = pokok * (margin / 100) * (tenor / 12);
    const totalPembiayaan = pokok + totalMargin;
    const angsuranBulanan = Math.ceil(totalPembiayaan / tenor);

    sheet.appendRow([
      id,
      data.id_anggota,
      today(),
      data.tujuan,
      data.akad,
      tenor,
      pokok,
      margin,
      totalPembiayaan,
      angsuranBulanan,
      CONFIG.LOAN_STATUS.PENDING,
    ]);

    AuditService.log(user.email, 'CREATE', 'LOAN', `ID: ${id}, Anggota: ${data.id_anggota}, Pokok: ${pokok}`);
    NotificationService.sendLoanRequest(data.id_anggota, id, pokok);
    return { id, angsuranBulanan, totalPembiayaan };
  },

  approve(id, user) {
    this._requireRole(user, [CONFIG.ROLES.ADMIN, CONFIG.ROLES.MANAGER]);
    this._updateStatus(id, CONFIG.LOAN_STATUS.APPROVED);
    AuditService.log(user.email, 'APPROVE', 'LOAN', `ID: ${id}`);
    NotificationService.sendLoanApproval(id);
    return { success: true };
  },

  reject(id, reason, user) {
    this._requireRole(user, [CONFIG.ROLES.ADMIN, CONFIG.ROLES.MANAGER]);
    this._updateStatus(id, CONFIG.LOAN_STATUS.REJECTED);
    AuditService.log(user.email, 'REJECT', 'LOAN', `ID: ${id}, Reason: ${reason}`);
    return { success: true };
  },

  disburse(id, user) {
    this._requireRole(user, [CONFIG.ROLES.ADMIN, CONFIG.ROLES.CASHIER]);
    const loan = this.getById(id);
    if (loan.status !== CONFIG.LOAN_STATUS.APPROVED) {
      throw new Error('Pinjaman harus berstatus Approved sebelum dicairkan');
    }

    // Change status to Active
    this._updateStatus(id, CONFIG.LOAN_STATUS.ACTIVE);

    // Auto-generate installment schedule
    this._generateSchedule(loan);

    // Record cash outflow
    CashService.create({
      tanggal:    today(),
      kategori:   'Pencairan Pinjaman',
      jenis:      'Keluar',
      nominal:    loan.pokok_pinjaman,
      keterangan: `Pencairan PIN ${id}`,
    }, user);

    AuditService.log(user.email, 'DISBURSE', 'LOAN', `ID: ${id}`);
    return { success: true };
  },

  _generateSchedule(loan) {
    const angsuranSheet = getSheet(CONFIG.SHEETS.ANGSURAN);
    const startDate = new Date();

    for (let i = 1; i <= loan.tenor; i++) {
      const dueDate = new Date(startDate);
      dueDate.setMonth(dueDate.getMonth() + i);
      const dueDateStr = Utilities.formatDate(dueDate, CONFIG.TIMEZONE, 'yyyy-MM-dd');
      const angsuranId = generateId('ANG');

      angsuranSheet.appendRow([
        angsuranId,
        loan.id,
        i,
        dueDateStr,
        loan.angsuran_bulanan,
        '',
        CONFIG.INSTALLMENT_STATUS.PENDING,
      ]);
    }
  },

  _getSchedule(loanId) {
    const sheet = getSheet(CONFIG.SHEETS.ANGSURAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    return rows
      .filter(r => r[1] === loanId)
      .map(r => ({
        id:               r[0],
        pinjaman_id:      r[1],
        bulan_ke:         r[2],
        jatuh_tempo:      r[3] ? Utilities.formatDate(new Date(r[3]), CONFIG.TIMEZONE, 'yyyy-MM-dd') : '',
        nominal:          r[4],
        tanggal_bayar:    r[5] ? Utilities.formatDate(new Date(r[5]), CONFIG.TIMEZONE, 'yyyy-MM-dd') : '',
        status:           r[6],
      }));
  },

  _updateStatus(id, status) {
    const sheet = getSheet(CONFIG.SHEETS.PINJAMAN);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][this.COLS.ID] === id) {
        sheet.getRange(i + 1, 11).setValue(status);
        return;
      }
    }
    throw new Error('Loan not found: ' + id);
  },

  _validateLoan(data) {
    if (!data.id_anggota)      throw new Error('ID Anggota wajib diisi');
    if (!data.pokok_pinjaman)  throw new Error('Pokok pinjaman wajib diisi');
    if (!data.tenor)           throw new Error('Tenor wajib diisi');
    if (data.pokok_pinjaman <= 0) throw new Error('Pokok pinjaman harus lebih dari 0');
    if (data.tenor <= 0 || data.tenor > 60) throw new Error('Tenor harus antara 1-60 bulan');
  },

  _requireRole(user, roles) {
    if (!roles.includes(user.role)) {
      throw new Error('Akses ditolak. Role tidak cukup: ' + user.role);
    }
  },

  _rowToObj(r) {
    const c = this.COLS;
    return {
      id:               r[c.ID],
      id_anggota:       r[c.ANGGOTA],
      tanggal_akad:     r[c.TGL_AKAD] ? Utilities.formatDate(new Date(r[c.TGL_AKAD]), CONFIG.TIMEZONE, 'yyyy-MM-dd') : '',
      tujuan:           r[c.TUJUAN],
      akad:             r[c.AKAD],
      tenor:            r[c.TENOR],
      pokok_pinjaman:   r[c.POKOK],
      margin:           r[c.MARGIN],
      total_pembiayaan: r[c.TOTAL],
      angsuran_bulanan: r[c.ANGSURAN],
      status:           r[c.STATUS],
    };
  },
};
