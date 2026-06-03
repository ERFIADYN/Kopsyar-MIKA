// ============================================================
// Services/MemberService.gs — Member Management
// Koperasi ERP System
// ============================================================

const MemberService = {

  COLS: { ID:0, NAMA:1, NIK:2, TGL_MASUK:3, STATUS:4, EMAIL:5, PHONE:6, ADDRESS:7 },

  getAll() {
    const sheet = getSheet(CONFIG.SHEETS.MASTER);
    const rows  = sheet.getDataRange().getValues().slice(1);
    return rows.map(r => this._rowToObj(r)).filter(m => m.id);
  },

  getById(id) {
    const sheet = getSheet(CONFIG.SHEETS.MASTER);
    const rows  = sheet.getDataRange().getValues().slice(1);
    const row   = rows.find(r => r[this.COLS.ID] === id);
    if (!row) throw new Error('Member not found: ' + id);
    return this._rowToObj(row);
  },

  create(data, user) {
    this._validateMember(data);
    const sheet = getSheet(CONFIG.SHEETS.MASTER);
    const id    = generateId('ANG');

    sheet.appendRow([
      id,
      data.nama,
      data.nik,
      data.tanggal_masuk || today(),
      'Active',
      data.email || '',
      data.phone || '',
      data.address || '',
    ]);

    AuditService.log(user.email, 'CREATE', 'MEMBER', `ID: ${id}, Nama: ${data.nama}`);
    return { id };
  },

  update(data, user) {
    const sheet = getSheet(CONFIG.SHEETS.MASTER);
    const rows  = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (rows[i][this.COLS.ID] === data.id) {
        sheet.getRange(i + 1, 2).setValue(data.nama);
        sheet.getRange(i + 1, 3).setValue(data.nik);
        sheet.getRange(i + 1, 6).setValue(data.email || '');
        sheet.getRange(i + 1, 7).setValue(data.phone || '');
        sheet.getRange(i + 1, 8).setValue(data.address || '');
        AuditService.log(user.email, 'UPDATE', 'MEMBER', `ID: ${data.id}`);
        return { success: true };
      }
    }
    throw new Error('Member not found: ' + data.id);
  },

  disable(id, user) {
    const sheet = getSheet(CONFIG.SHEETS.MASTER);
    const rows  = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (rows[i][this.COLS.ID] === id) {
        sheet.getRange(i + 1, 5).setValue('Inactive');
        AuditService.log(user.email, 'DISABLE', 'MEMBER', `ID: ${id}`);
        return { success: true };
      }
    }
    throw new Error('Member not found: ' + id);
  },

  _validateMember(data) {
    if (!data.nama)       throw new Error('Nama wajib diisi');
    if (!data.nik)        throw new Error('NIK wajib diisi');
    if (data.nik.length !== 16) throw new Error('NIK harus 16 digit');
  },

  _rowToObj(r) {
    const c = this.COLS;
    return {
      id:            r[c.ID],
      nama:          r[c.NAMA],
      nik:           r[c.NIK],
      tanggal_masuk: r[c.TGL_MASUK] ? Utilities.formatDate(new Date(r[c.TGL_MASUK]), CONFIG.TIMEZONE, 'yyyy-MM-dd') : '',
      status:        r[c.STATUS],
      email:         r[c.EMAIL],
      phone:         r[c.PHONE],
      address:       r[c.ADDRESS],
    };
  },
};
