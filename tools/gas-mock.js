// Minimal in-memory emulation of the Apps Script services Code.gs uses, for tests and local development.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
function makeSheet(name) {
  const sh = { name, data: [], hidden: false };
  const ensure = (r, c) => { while (sh.data.length < r) sh.data.push([]); for (const row of sh.data) while (row.length < c) row.push(''); };
  sh.getName = () => name;
  sh.getLastRow = () => sh.data.length;
  sh.getMaxRows = () => Math.max(sh.data.length, 1000);
  sh.hideSheet = () => { sh.hidden = true; };
  sh.setFrozenRows = () => {};
  sh.deleteRow = (r) => { sh.data.splice(r - 1, 1); };
  sh.appendRow = (row) => { sh.data.push(row.slice()); };
  sh.getDataRange = () => ({ getValues: () => sh.data.map((r) => r.slice()) });
  sh.getRange = (r, c, nr = 1, nc = 1) => ({
    setValues: (vals) => { ensure(r + nr - 1, c + nc - 1); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.data[r - 1 + i][c - 1 + j] = vals[i][j]; },
    getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = sh.data[r - 1 + i] || []; const o = []; for (let j = 0; j < nc; j++) o.push(row[c - 1 + j] ?? ''); out.push(o); } return out; },
    setNumberFormat: () => {}, setNumberFormats: () => {},
  });
  return sh;
}
function createGas(codePath) {
  const sheets = {}, props = {}, logs = [], cache = {}, fetches = [], lockState = { held: false };
  let fetchImpl = () => ({ code: 404, body: '' });
  const ss = { getId: () => 'SHEET', getName: () => 'Health App', getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)) };
  const ctx = {
    console, Date, JSON, Math, String, Number, Array, Object, Error, isFinite, isNaN, RegExp,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
    // One script-wide lock, like Apps Script. Asking for it while it's held fails (in real Apps Script the second
    // request waits until it times out), which is how a request that calls back into the script would stall.
    LockService: { getScriptLock: () => ({ waitLock() { if (lockState.held) throw new Error('Lock timeout: another request holds the lock'); lockState.held = true; }, releaseLock() { lockState.held = false; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      // Like Apps Script: formats in the given time zone; supports yyyy MM dd HH mm ss u (1 = Monday).
      formatDate: (d, tz, pat) => {
        const parts = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).forEach((x) => { parts[x.type] = x.value; });
        const u = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[parts.weekday];
        return String(pat || 'yyyy-MM-dd').replace(/yyyy|MM|dd|HH|mm|ss|u/g, (t) => ({ yyyy: parts.year, MM: parts.month, dd: parts.day, HH: parts.hour, mm: parts.minute, ss: parts.second, u: String(u) })[t]);
      },
    },
    Session: { getScriptTimeZone: () => 'Asia/Manila' },
    Logger: { log: (m) => logs.push(m) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => ({ getFiles: () => ({ hasNext: () => false }) }), getFileById: () => ({ makeCopy: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    UrlFetchApp: { fetch: (url, opt) => { fetches.push(url); const r = fetchImpl(url, opt); return { getResponseCode: () => r.code, getContentText: () => r.body }; } },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create() {} }) }) }) }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath || path.join(__dirname, '../backend/Code.gs'), 'utf8'), ctx);
  const call = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  return { ctx, sheets, props, logs, call, fetches, setFetch: (f) => { fetchImpl = f; } };
}
module.exports = { createGas };
