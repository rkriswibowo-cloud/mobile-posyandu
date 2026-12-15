const QUEUE_SHEET = 'Pemeriksaan Tertunda';
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ROWS = 5000;

function doPost(event) {
  try {
    const contents = event && event.postData && event.postData.contents;
    if (!contents || contents.length > 12000) return reply_(false);
    const input = JSON.parse(contents);
    if (!input) return reply_(false);
    const scope = authorizedScope_(input.credential);
    if (!scope) return reply_(false);
    if (input.action === 'list') return listBackups_(scope);
    if (typeof input.id !== 'string' || !/^[a-z0-9-]{20,70}$/.test(input.id)) return reply_(false);
    if (input.action !== 'remove' && (input.action !== 'store' || typeof input.ciphertext !== 'string'
      || input.ciphertext.length > 9000 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(input.ciphertext))) return reply_(false);

    return withLock_(() => {
      const sheet = queueSheet_();
      const count = sheet.getLastRow() - 1;
      const key = scope + ':' + input.id;
      const match = count ? sheet.getRange(2, 1, count, 1).createTextFinder(key).matchEntireCell(true).findNext() : null;
      if (input.action === 'remove') {
        if (match) sheet.deleteRow(match.getRow());
      } else if (!match) {
        if (count >= MAX_ROWS) return reply_(false);
        sheet.appendRow([key, Date.now(), 'b64:' + input.ciphertext]);
      }
      SpreadsheetApp.flush();
      return reply_(true);
    });
  } catch (error) {
    return reply_(false);
  }
}

function listBackups_(scope) {
  return withLock_(() => {
    const sheet = queueSheet_();
    const count = sheet.getLastRow() - 1;
    const cutoff = Date.now() - RETENTION_MS;
    const prefix = scope + ':';
    const entries = count ? sheet.getRange(2, 1, count, 3).getValues()
      .filter(([key, date]) => String(key).startsWith(prefix) && date > cutoff)
      .slice(0, 100)
      .map(([key, , data]) => ({ id: key.slice(prefix.length), ciphertext: data.slice(4) })) : [];
    return reply_(true, entries);
  });
}

function authorizedScope_(credential) {
  const match = typeof credential === 'string' && /^([a-f0-9]{64})\.([0-9]{10})\.([a-f0-9]{64})$/.exec(credential);
  if (!match || Number(match[2]) * 1000 <= Date.now()) return null;
  const secret = PropertiesService.getScriptProperties().getProperty('POSYANDU_FALLBACK_SIGNING_KEY');
  if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return null;
  const signature = Utilities.computeHmacSha256Signature('posyandu-fallback:' + match[1] + '.' + match[2], secret)
    .map((byte) => ('0' + (byte & 255).toString(16)).slice(-2)).join('');
  let different = 0;
  for (let index = 0; index < signature.length; index++) {
    different |= signature.charCodeAt(index) ^ match[3].charCodeAt(index);
  }
  return different === 0 ? match[1] : null;
}

function queueSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('POSYANDU_FALLBACK_SPREADSHEET_ID');
  if (!id) throw new Error('Spreadsheet cadangan belum diatur.');
  const spreadsheet = SpreadsheetApp.openById(id);
  const existing = spreadsheet.getSheetByName(QUEUE_SHEET);
  if (existing) return existing;
  const sheet = spreadsheet.insertSheet(QUEUE_SHEET);
  sheet.appendRow(['Kunci antrean', 'Waktu simpan (epoch ms)', 'Data terenkripsi']);
  return sheet;
}

function withLock_(action) {
  const lock = LockService.getScriptLock();
  lock.waitLock(3500);
  try {
    return action();
  } finally {
    lock.releaseLock();
  }
}

function purgeExpired() {
  withLock_(() => {
    const sheet = queueSheet_();
    const count = sheet.getLastRow() - 1;
    if (!count) return;
    const cutoff = Date.now() - RETENTION_MS;
    const dates = sheet.getRange(2, 2, count, 1).getValues();
    // Entri baru selalu ditambahkan di akhir, sehingga data kedaluwarsa berada di awal.
    const firstCurrent = dates.findIndex(([savedAt]) => savedAt > cutoff);
    const expired = firstCurrent === -1 ? count : firstCurrent;
    if (expired) sheet.deleteRows(2, expired);
    SpreadsheetApp.flush();
  });
}

function installRetentionTrigger() {
  if (!ScriptApp.getProjectTriggers().some((trigger) => trigger.getHandlerFunction() === 'purgeExpired')) {
    ScriptApp.newTrigger('purgeExpired').timeBased().everyDays(1).create();
  }
}

function reply_(ok, entries) {
  return ContentService.createTextOutput(JSON.stringify({ ok, entries })).setMimeType(ContentService.MimeType.JSON);
}
