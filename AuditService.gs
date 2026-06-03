// ============================================================
// Services/AuditService.gs — Audit Logging
// Koperasi ERP System
// ============================================================

const AuditService = {

  log(user, action, module, data) {
    try {
      const sheet = getSheet(CONFIG.SHEETS.AUDIT_LOG);
      sheet.appendRow([now(), user, action, module, data]);
    } catch (e) {
      Logger.log('AuditService error: ' + e.message);
    }
  },

  getAll(filter = {}) {
    const sheet = getSheet(CONFIG.SHEETS.AUDIT_LOG);
    const rows  = sheet.getDataRange().getValues().slice(1);
    let logs = rows.map(r => ({
      datetime: r[0],
      user:     r[1],
      action:   r[2],
      module:   r[3],
      data:     r[4],
    })).reverse(); // newest first

    if (filter.module) logs = logs.filter(l => l.module === filter.module);
    if (filter.user)   logs = logs.filter(l => l.user   === filter.user);

    return logs.slice(0, filter.limit || 100);
  },
};


// ============================================================
// Services/NotificationService.gs — Email Notifications
// Koperasi ERP System
// ============================================================

const NotificationService = {

  sendLoanRequest(memberId, loanId, amount) {
    try {
      const member = MemberService.getById(memberId);
      if (!member.email) return;

      const subject = `[${CONFIG.APP_NAME}] Pengajuan Pinjaman Diterima`;
      const body = `
Yth. ${member.nama},

Pengajuan pinjaman Anda telah kami terima dengan detail berikut:
- ID Pinjaman  : ${loanId}
- Nominal      : ${formatCurrency(amount)}
- Status       : Menunggu Persetujuan

Kami akan menginformasikan hasil keputusan dalam 1–3 hari kerja.

Terima kasih,
Tim ${CONFIG.APP_NAME}
      `.trim();

      GmailApp.sendEmail(member.email, subject, body);
    } catch (e) {
      Logger.log('NotificationService.sendLoanRequest error: ' + e.message);
    }
  },

  sendLoanApproval(loanId) {
    try {
      const loan   = LoanService.getById(loanId);
      const member = MemberService.getById(loan.id_anggota);
      if (!member.email) return;

      const subject = `[${CONFIG.APP_NAME}] Pinjaman Anda Disetujui ✓`;
      const body = `
Yth. ${member.nama},

Selamat! Pengajuan pinjaman Anda telah DISETUJUI.

Detail:
- ID Pinjaman      : ${loanId}
- Total Pembiayaan : ${formatCurrency(loan.total_pembiayaan)}
- Angsuran/Bulan   : ${formatCurrency(loan.angsuran_bulanan)}
- Tenor            : ${loan.tenor} bulan

Dana akan segera dicairkan. Mohon hubungi kantor koperasi.

Terima kasih,
Tim ${CONFIG.APP_NAME}
      `.trim();

      GmailApp.sendEmail(member.email, subject, body);
    } catch (e) {
      Logger.log('NotificationService.sendLoanApproval error: ' + e.message);
    }
  },

  sendInstallmentReminder(memberId, loanId, dueDate, amount) {
    try {
      const member = MemberService.getById(memberId);
      if (!member.email) return;

      const subject = `[${CONFIG.APP_NAME}] Pengingat Angsuran Jatuh Tempo`;
      const body = `
Yth. ${member.nama},

Mengingatkan bahwa angsuran pinjaman Anda akan jatuh tempo:
- ID Pinjaman  : ${loanId}
- Jatuh Tempo  : ${dueDate}
- Nominal      : ${formatCurrency(amount)}

Harap melakukan pembayaran tepat waktu untuk menghindari denda.

Terima kasih,
Tim ${CONFIG.APP_NAME}
      `.trim();

      GmailApp.sendEmail(member.email, subject, body);
    } catch (e) {
      Logger.log('NotificationService.sendInstallmentReminder error: ' + e.message);
    }
  },

  /**
   * Trigger: run daily via Apps Script time trigger.
   * Sends reminders for installments due in 3 days.
   */
  runDailyReminders() {
    const sheet = getSheet(CONFIG.SHEETS.ANGSURAN);
    const rows  = sheet.getDataRange().getValues().slice(1);
    const in3days = new Date();
    in3days.setDate(in3days.getDate() + 3);
    const targetDate = Utilities.formatDate(in3days, CONFIG.TIMEZONE, 'yyyy-MM-dd');

    rows.forEach(r => {
      const dueDate = r[3] ? Utilities.formatDate(new Date(r[3]), CONFIG.TIMEZONE, 'yyyy-MM-dd') : '';
      if (dueDate === targetDate && r[6] === CONFIG.INSTALLMENT_STATUS.PENDING) {
        const loanId = r[1];
        try {
          const loan = LoanService.getById(loanId);
          this.sendInstallmentReminder(loan.id_anggota, loanId, dueDate, r[4]);
        } catch (e) {
          Logger.log('Reminder error for loan ' + loanId + ': ' + e.message);
        }
      }
    });
  },
};
