/**
 * Health & Nutrition App — Google Apps Script backend.
 * Storage: the Google Sheet this script is bound to (one tab per table).
 * Every request after sign-in carries a session token; all reads and writes are scoped to that token's profile.
 */

var API_VERSION = 1;
var SESSION_DAYS = 180;
var MAX_FAILED = 5;
var LOCK_MINUTES = 15;
var BACKUP_FOLDER = 'Health App Backups';
var BACKUPS_KEPT = 14;

var SCHEMA = {
  profiles: ['id', 'profile_id', 'name', 'dob', 'sex', 'height_cm', 'activity', 'goal', 'units', 'theme', 'accent', 'dash', 'avatar', 'favs', 'created_at', 'updated_at', 'deleted', 'server_at'],
  targets: ['id', 'profile_id', 'effective_from', 'kcal', 'p', 'c', 'f', 'fib', 'steps', 'water_ml', 'sleep_min', 'goal_kg', 'src', 'updated_at', 'deleted', 'server_at'],
  foods: ['id', 'profile_id', 'name', 'kind', 'ref_qty', 'ref_unit', 'kcal', 'p', 'c', 'f', 'fib', 'sugar', 'satfat', 'sodium', 'piece_g', 'tbsp_g', 'tsp_g', 'cup_g', 'custom_name', 'custom_g', 'origin', 'barcode', 'fav', 'recipe_json', 'updated_at', 'deleted', 'server_at'],
  diary: ['id', 'profile_id', 'date', 'meal', 'food_id', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'origin', 'logged_at', 'updated_at', 'deleted', 'server_at'],
  weights: ['id', 'profile_id', 'date', 'kg', 'note', 'updated_at', 'deleted', 'server_at'],
  measures: ['id', 'profile_id', 'date', 'site', 'value', 'updated_at', 'deleted', 'server_at'],
  water: ['id', 'profile_id', 'date', 'time', 'ml', 'updated_at', 'deleted', 'server_at'],
  reminders: ['id', 'profile_id', 'title', 'category', 'time', 'days', 'start', 'end', 'enabled', 'updated_at', 'deleted', 'server_at'],
  activity_daily: ['id', 'profile_id', 'date', 'source', 'steps', 'distance_m', 'active_kcal', 'exercise_min', 'synced_at', 'updated_at', 'deleted', 'server_at'],
  sleep_daily: ['id', 'profile_id', 'date', 'source', 'asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min', 'bed_at', 'wake_at', 'synced_at', 'updated_at', 'deleted', 'server_at']
};
var PRIVATE = {
  _auth: ['profile_id', 'salt', 'pin_hash', 'failed', 'locked_until', 'updated_at'],
  _sessions: ['token_hash', 'profile_id', 'created', 'expires', 'device'],
  _log: ['at', 'profile_id', 'action', 'detail']
};

// Validation: numeric fields with allowed ranges. Anything else is a string (max 500 chars; recipe_json/dash/units 50,000; avatar 45,000).
var NUM = {
  height_cm: [50, 260], activity: [1, 2.5], ref_qty: [0.001, 100000], kcal: [0, 100000], p: [0, 10000], c: [0, 10000], f: [0, 10000], fib: [0, 10000], sugar: [0, 10000], satfat: [0, 10000], sodium: [0, 100000],
  piece_g: [0, 100000], tbsp_g: [0, 1000], tsp_g: [0, 1000], cup_g: [0, 5000], custom_g: [0, 100000], qty: [0, 100000], grams: [0, 100000],
  steps: [0, 200000], water_ml: [0, 20000], sleep_min: [0, 1440], goal_kg: [20, 400], kg: [20, 400], value: [0, 1000], ml: [1, 10000],
  distance_m: [0, 500000], active_kcal: [0, 20000], exercise_min: [0, 1440], asleep_min: [0, 1440], deep_min: [0, 1440], rem_min: [0, 1440], light_min: [0, 1440], awake_min: [0, 1440]
};
var BOOL = { deleted: 1, fav: 1, enabled: 1 };
var DATE_FIELDS = { date: 1, dob: 1, effective_from: 1, start: 1, end: 1 };
var ENUMS = { kind: ['prepared', 'ingredient'], ref_unit: ['g', 'ml'], sex: ['male', 'female', ''], meal: ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Other'] };

// ---------------- HTTP entry points ----------------
function doGet() { return json_({ ok: true, app: 'health-app', api: API_VERSION }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e && e.postData && e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  try { return json_(handle_(req)); }
  catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}

// Tables every profile can read and edit (the household food library). Everything else stays private to its profile.
var SHARED = { foods: true };
var SHORTCUT_DEVICE = 'iPhone Shortcut (steps and sleep only)';

function handle_(req) {
  var a = req.action;
  if (a === 'status') return { ok: true, api: API_VERSION, profiles: listProfiles_(), serverTime: now_() };
  if (a === 'createProfile') return withLock_(function () { return createProfile_(req); });
  if (a === 'login') return withLock_(function () { return login_(req); });
  var s = session_(req.token);
  if (!s) return { ok: false, error: 'auth' };
  // A Shortcut code can only add steps and sleep; it can't read or change anything else.
  if (String(s.device) === SHORTCUT_DEVICE) {
    if (a === 'ingest') return withLock_(function () { return ingest_(s.profile_id, req); });
    return { ok: false, error: 'auth' };
  }
  if (a === 'shortcutToken') return withLock_(function () { return { ok: true, token: newSession_(s.profile_id, SHORTCUT_DEVICE) }; });
  if (a === 'push') return withLock_(function () { return push_(s.profile_id, req.changes || {}); });
  if (a === 'pull') return pull_(s.profile_id, req.since || '');
  if (a === 'logout') return withLock_(function () { return logout_(req.token); });
  if (a === 'changePin') return withLock_(function () { return changePin_(s.profile_id, req.oldPin, req.newPin); });
  if (a === 'deleteMyData') return withLock_(function () { return deleteMyData_(s.profile_id, req.pin); });
  if (a === 'foodSearch') return foodSearch_(req.q, req.source);
  throw new Error('unknown_action');
}

// ---------------- Setup and backups (run from the editor) ----------------
function setup() {
  var ss = ss_();
  Object.keys(SCHEMA).forEach(function (t) { ensureSheet_(ss, t, SCHEMA[t]); });
  Object.keys(PRIVATE).forEach(function (t) { var sh = ensureSheet_(ss, t, PRIVATE[t]); if (sh.hideSheet) sh.hideSheet(); });
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SETUP_CODE')) props.setProperty('SETUP_CODE', Utilities.getUuid().slice(0, 8).toUpperCase());
  var code = props.getProperty('SETUP_CODE');
  Logger.log('Setup complete. Profile setup code: ' + code);
  return code;
}

function installBackupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupNow') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupNow').timeBased().everyDays(1).atHour(3).create();
}

function backupNow() {
  var ss = ss_();
  var it = DriveApp.getFoldersByName(BACKUP_FOLDER);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' backup ' + now_().slice(0, 10), folder);
  var files = [], fi = folder.getFiles();
  while (fi.hasNext()) files.push(fi.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(BACKUPS_KEPT).forEach(function (f) { f.setTrashed(true); });
  return files.length;
}

// ---------------- Auth ----------------
function listProfiles_() {
  return rows_('profiles').filter(function (r) { return !truthy_(r.deleted); }).map(function (r) { return { id: r.id, name: r.name }; });
}

function createProfile_(req) {
  var code = PropertiesService.getScriptProperties().getProperty('SETUP_CODE');
  if (!code || String(req.setupCode || '').trim().toUpperCase() !== code) return { ok: false, error: 'setup_code' };
  var name = String(req.name || '').trim();
  if (!name || name.length > 40) return { ok: false, error: 'name' };
  if (!validPin_(req.pin)) return { ok: false, error: 'pin_format' };
  if (listProfiles_().some(function (p) { return String(p.name).toLowerCase() === name.toLowerCase(); })) return { ok: false, error: 'name_taken' };
  var id = Utilities.getUuid(), t = now_(), salt = Utilities.getUuid();
  appendRow_('profiles', { id: id, profile_id: id, name: name, units: '', created_at: t, updated_at: t, deleted: false, server_at: t });
  appendRow_('_auth', { profile_id: id, salt: salt, pin_hash: hash_(salt + ':' + req.pin), failed: 0, locked_until: '', updated_at: t });
  log_(id, 'createProfile', name);
  return { ok: true, profileId: id, token: newSession_(id, req.device) };
}

function login_(req) {
  var auth = findRow_('_auth', 'profile_id', req.profileId);
  if (!auth) return { ok: false, error: 'login' };
  var r = auth.obj, t = now_();
  if (r.locked_until && String(r.locked_until) > t) return { ok: false, error: 'locked', until: r.locked_until };
  if (hash_(r.salt + ':' + req.pin) !== r.pin_hash) {
    var failed = Number(r.failed || 0) + 1;
    var upd = { failed: failed >= MAX_FAILED ? 0 : failed, locked_until: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : '', updated_at: t };
    updateRow_('_auth', auth.row, merge_(r, upd));
    log_(req.profileId, 'loginFailed', String(failed));
    return { ok: false, error: failed >= MAX_FAILED ? 'locked' : 'login', attemptsLeft: Math.max(0, MAX_FAILED - failed) };
  }
  updateRow_('_auth', auth.row, merge_(r, { failed: 0, locked_until: '', updated_at: t }));
  return { ok: true, profileId: r.profile_id, token: newSession_(r.profile_id, req.device) };
}

function newSession_(profileId, device) {
  var token = Utilities.getUuid() + Utilities.getUuid();
  appendRow_('_sessions', { token_hash: hash_(token), profile_id: profileId, created: now_(), expires: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString(), device: String(device || '').slice(0, 80) });
  return token;
}

function session_(token) {
  if (!token || typeof token !== 'string' || token.length < 30) return null;
  var f = findRow_('_sessions', 'token_hash', hash_(token));
  if (!f || String(f.obj.expires) < now_()) return null;
  return f.obj;
}

function logout_(token) {
  var f = findRow_('_sessions', 'token_hash', hash_(token));
  if (f) sheet_('_sessions').deleteRow(f.row);
  return { ok: true };
}

function changePin_(profileId, oldPin, newPin) {
  if (!validPin_(newPin)) return { ok: false, error: 'pin_format' };
  var auth = findRow_('_auth', 'profile_id', profileId);
  if (!auth || hash_(auth.obj.salt + ':' + oldPin) !== auth.obj.pin_hash) return { ok: false, error: 'login' };
  var salt = Utilities.getUuid();
  updateRow_('_auth', auth.row, merge_(auth.obj, { salt: salt, pin_hash: hash_(salt + ':' + newPin), updated_at: now_() }));
  return { ok: true };
}

function deleteMyData_(profileId, pin) {
  var auth = findRow_('_auth', 'profile_id', profileId);
  if (!auth || hash_(auth.obj.salt + ':' + pin) !== auth.obj.pin_hash) return { ok: false, error: 'login' };
  var removed = 0;
  // The shared food library is kept: the other profile may be using those foods.
  Object.keys(SCHEMA).forEach(function (t) { if (!SHARED[t]) removed += deleteWhere_(t, 'profile_id', profileId); });
  deleteWhere_('_sessions', 'profile_id', profileId);
  deleteWhere_('_auth', 'profile_id', profileId);
  log_(profileId, 'deleteMyData', String(removed));
  return { ok: true, removed: removed };
}

function validPin_(pin) { return typeof pin === 'string' && /^\d{4,8}$/.test(pin); }

// ---------------- Sync ----------------
function push_(profileId, changes) {
  var accepted = [], rejected = [], t = now_();
  Object.keys(changes).forEach(function (table) {
    if (!SCHEMA[table]) { rejected.push({ table: table, reason: 'unknown_table' }); return; }
    var list = changes[table];
    if (!Array.isArray(list) || list.length > 500) { rejected.push({ table: table, reason: 'batch' }); return; }
    var sh = sheet_(table), cols = SCHEMA[table], idIdx = 0, pidIdx = 1;
    var data = sh.getDataRange().getValues(), index = {};
    for (var i = 1; i < data.length; i++) index[String(data[i][idIdx])] = i;
    var appends = [];
    list.forEach(function (raw) {
      var v = validate_(table, raw);
      if (v.error) { rejected.push({ table: table, id: raw && raw.id, reason: v.error }); return; }
      var row = v.row;
      if (table === 'profiles') { if (row.id !== profileId) { rejected.push({ table: table, id: row.id, reason: 'forbidden' }); return; } }
      row.profile_id = profileId;
      row.server_at = t;
      var at = index[row.id];
      if (at === -1) { rejected.push({ table: table, id: row.id, reason: 'stale' }); return; }   // same id twice in one batch
      if (at !== undefined) {
        if (String(data[at][pidIdx]) !== profileId) {
          if (!SHARED[table]) { rejected.push({ table: table, id: row.id, reason: 'forbidden' }); return; }
          row.profile_id = String(data[at][pidIdx]);   // shared rows keep the profile that added them
        }
        var existingUpd = String(data[at][cols.indexOf('updated_at')] || '');
        if (existingUpd && String(row.updated_at) < existingUpd) { rejected.push({ table: table, id: row.id, reason: 'stale' }); return; }
        if (table === 'profiles') { row.name = data[at][cols.indexOf('name')]; row.created_at = data[at][cols.indexOf('created_at')]; }
        var vals = cols.map(function (c) { return cell_(row[c]); });
        sh.getRange(at + 1, 1, 1, cols.length).setValues([vals]);
        data[at] = vals;
      } else {
        if (table === 'profiles') { rejected.push({ table: table, id: row.id, reason: 'forbidden' }); return; }
        var nv = cols.map(function (c) { return cell_(row[c]); });
        appends.push(nv); index[row.id] = -1;
      }
      accepted.push({ table: table, id: row.id });
    });
    if (appends.length) {
      var rg = sh.getRange(sh.getLastRow() + 1, 1, appends.length, cols.length);
      // Keep text columns as plain text past the rows formatted by setup(), so Sheets never turns dates or times into other types.
      var fmt = cols.map(function (c) { return NUM[c] || BOOL[c] ? 'General' : '@'; });
      if (rg.setNumberFormats) rg.setNumberFormats(appends.map(function () { return fmt; }));
      rg.setValues(appends);
    }
  });
  return { ok: true, accepted: accepted, rejected: rejected, serverTime: t };
}

function pull_(profileId, since) {
  var out = {}, t = now_();
  Object.keys(SCHEMA).forEach(function (table) {
    out[table] = rows_(table).filter(function (r) { return (SHARED[table] || r.profile_id === profileId) && (!since || String(r.server_at) > since); }).map(parseRow_);
  });
  return { ok: true, rows: out, serverTime: t };
}

// ---------------- iPhone Shortcut backup ----------------
// Body: { action: 'ingest', token, date?, steps?, active_kcal?, distance_m?, exercise_min?, asleep_min?, sleep_date? }
// Numbers may arrive as text from Shortcuts ("7842.0"); blanks are skipped. One row per day per profile, replaced on each run.
function ingest_(pid, req) {
  var day = /^\d{4}-\d{2}-\d{2}$/.test(String(req.date || '')) ? String(req.date) : isoDay_(new Date());
  // Shortcuts may send "7842", "7,842 steps", "412.6 kcal", a list, or one value per line. Take the number in each
  // item (ignoring thousands separators and units) and add the items up; anything with no number at all is an error.
  var num = function (v) {
    if (v === undefined || v === null) return null;
    var items = Array.isArray(v) ? v : String(v).split(/[\r\n]+/);
    var total = 0, found = false, blank = true;
    items.forEach(function (it) {
      var t = String(it === null || it === undefined ? '' : it).replace(/[\s\u00a0\u202f,]/g, '');
      if (t === '') return;
      blank = false;
      var m = t.match(/-?\d+(\.\d+)?/);
      if (m) { total += Number(m[0]); found = true; }
    });
    if (blank) return null;
    return found ? Math.round(total) : NaN;
  };
  var t = now_(), changes = {};
  var act = { id: 'act-shortcut-' + pid + '-' + day, date: day, source: 'shortcut', steps: num(req.steps), distance_m: num(req.distance_m), active_kcal: num(req.active_kcal), exercise_min: num(req.exercise_min), synced_at: t, updated_at: t, deleted: false };
  if ([act.steps, act.distance_m, act.active_kcal, act.exercise_min].some(function (v) { return v !== null; })) changes.activity_daily = [act];
  var sd = /^\d{4}-\d{2}-\d{2}$/.test(String(req.sleep_date || '')) ? String(req.sleep_date) : day;
  var sl = { id: 'slp-shortcut-' + pid + '-' + sd, date: sd, source: 'shortcut', asleep_min: num(req.asleep_min), synced_at: t, updated_at: t, deleted: false };
  if (sl.asleep_min !== null) changes.sleep_daily = [sl];
  if (!changes.activity_daily && !changes.sleep_daily) return { ok: false, error: 'nothing_to_save' };
  var r = push_(pid, changes);
  if (r.rejected.length) {
    var bad = String(r.rejected[0].reason || ''), key = bad.split(':')[1] || '';
    return { ok: false, error: bad, field: r.rejected[0].table, received: key ? String(req[key] === undefined ? '' : req[key]).slice(0, 60) : '' };
  }
  return { ok: true, saved: r.accepted.length, date: day };
}

// ---------------- Online food search (proxy) ----------------
// USDA FoodData Central needs a free key from api.data.gov. It is kept in Script Properties (FDC_API_KEY),
// never in the app. Open Food Facts needs no key; the app calls it directly and only falls back to this proxy.
function foodSearch_(q, source) {
  q = String(q || '').trim().slice(0, 80);
  if (q.length < 2) return { ok: false, error: 'query' };
  var cache = CacheService.getScriptCache(), ck = 'fs:' + source + ':' + q.toLowerCase();
  var hit = cache.get(ck); if (hit) return JSON.parse(hit);
  var out;
  if (source === 'usda') {
    var key = PropertiesService.getScriptProperties().getProperty('FDC_API_KEY');
    if (!key) return { ok: false, error: 'no_key' };
    var url = 'https://api.nal.usda.gov/fdc/v1/foods/search?pageSize=15&dataType=' + encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS)') + '&query=' + encodeURIComponent(q) + '&api_key=' + encodeURIComponent(key);
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return { ok: false, error: 'usda_' + r.getResponseCode() };
    out = { ok: true, source: 'usda', items: usdaItems_(JSON.parse(r.getContentText())) };
  } else if (source === 'off') {
    var u2 = 'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,brands,nutriments,serving_quantity,serving_size&search_terms=' + encodeURIComponent(q);
    var r2 = UrlFetchApp.fetch(u2, { muteHttpExceptions: true, headers: { 'User-Agent': 'PersonalHealthApp/0.5 (Apps Script)' } });
    if (r2.getResponseCode() !== 200) return { ok: false, error: 'off_' + r2.getResponseCode() };
    out = { ok: true, source: 'off', raw: JSON.parse(r2.getContentText()).products || [] };
  } else return { ok: false, error: 'source' };
  try { cache.put(ck, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
var FDC_IDS_ = { kcal: [1008, 2047, 2048], kj: [1062], p: [1003], c: [1005], f: [1004], fib: [1079], sugar: [2000, 1063], satfat: [1258], sodium: [1093] };
function usdaItems_(res) {
  return (res.foods || []).map(function (f) {
    var byId = {}; (f.foodNutrients || []).forEach(function (n) { if (n.value != null) byId[n.nutrientId] = n.value; });
    var pick = function (ids) { for (var i = 0; i < ids.length; i++) if (byId[ids[i]] != null) return Number(byId[ids[i]]); return null; };
    var kcal = pick(FDC_IDS_.kcal); if (kcal == null && pick(FDC_IDS_.kj) != null) kcal = pick(FDC_IDS_.kj) / 4.184;
    return { id: 'fdc:' + f.fdcId, name: f.description, brand: f.brandOwner || '', kind: f.dataType, kcal: kcal, p: pick(FDC_IDS_.p), c: pick(FDC_IDS_.c), f: pick(FDC_IDS_.f), fib: pick(FDC_IDS_.fib), sugar: pick(FDC_IDS_.sugar), satfat: pick(FDC_IDS_.satfat), sodium: pick(FDC_IDS_.sodium), serving_g: (f.servingSizeUnit === 'g' || f.servingSizeUnit === 'GRM') ? f.servingSize : null };
  });
}

function validate_(table, raw) {
  if (!raw || typeof raw !== 'object') return { error: 'not_object' };
  var row = {};
  if (typeof raw.id !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(raw.id)) return { error: 'id' };
  if (typeof raw.updated_at !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(raw.updated_at)) return { error: 'updated_at' };
  var cols = SCHEMA[table];
  for (var i = 0; i < cols.length; i++) {
    var c = cols[i], v = raw[c];
    if (c === 'server_at' || c === 'profile_id') continue;
    if (v === undefined || v === null || v === '') { row[c] = ''; continue; }
    if (NUM[c]) {
      var n = Number(v);
      if (!isFinite(n)) return { error: 'number:' + c };
      if (n < NUM[c][0] || n > NUM[c][1]) return { error: 'range:' + c };
      row[c] = n;
    } else if (BOOL[c]) row[c] = v === true || v === 'true' || v === 1;
    else {
      var s = String(v);
      if (s.length > (c === 'avatar' ? 45000 : c === 'recipe_json' || c === 'dash' || c === 'units' || c === 'favs' ? 50000 : 500)) return { error: 'length:' + c };
      if (c === 'avatar' && !/^(photo:data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+|style:[a-z]+:[a-z0-9]{1,12})$/.test(s)) return { error: 'avatar' };
      if (DATE_FIELDS[c] && !/^\d{4}-\d\d-\d\d$/.test(s)) return { error: 'date:' + c };
      if (ENUMS[c] && ENUMS[c].indexOf(s) < 0) return { error: 'enum:' + c };
      row[c] = s;
    }
  }
  return { row: row };
}

function parseRow_(r) {
  var o = {};
  Object.keys(r).forEach(function (k) {
    var v = r[k];
    if (v instanceof Date) v = k === 'date' || DATE_FIELDS[k] ? isoDay_(v) : v.toISOString();
    if (BOOL[k]) v = v === true || v === 'TRUE' || v === 'true';
    else if (NUM[k]) v = v === '' ? null : Number(v);
    else v = v === undefined ? '' : String(v);
    o[k] = v;
  });
  return o;
}

// ---------------- Sheet helpers ----------------
function ss_() { var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID'); return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) { var sh = ss_().getSheetByName(name); if (!sh) throw new Error('missing_sheet:' + name + ' (run setup)'); return sh; }
function cols_(name) { return SCHEMA[name] || PRIVATE[name]; }
function ensureSheet_(ss, name, cols) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  // Migration: if the tab already has data under an older header, move every value to its column's new position.
  var data = sh.getLastRow() > 0 ? sh.getDataRange().getValues() : [];
  var old = data.length ? data[0].map(function (h) { return String(h); }) : [];
  var same = old.length >= cols.length && cols.every(function (c, i) { return old[i] === c; });
  if (data.length > 1 && old[0] && !same) {
    var moved = data.slice(1).map(function (r) { return cols.map(function (c) { var k = old.indexOf(c); return k < 0 ? '' : r[k]; }); });
    var width = Math.max(old.length, cols.length);
    sh.getRange(1, 1, data.length, width).setValues(data.map(function () { var e = []; for (var i = 0; i < width; i++) e.push(''); return e; }));
    sh.getRange(2, 1, moved.length, cols.length).setValues(moved);
  }
  sh.getRange(1, 1, 1, cols.length).setValues([cols]);
  if (sh.setFrozenRows) sh.setFrozenRows(1);
  // Text columns are formatted as plain text so Sheets never turns dates or IDs into other types.
  cols.forEach(function (c, i) { if (!NUM[c] && !BOOL[c]) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@'); });
  return sh;
}
function rows_(name) {
  var cols = cols_(name), data = sheet_(name).getDataRange().getValues(), out = [];
  for (var i = 1; i < data.length; i++) { var o = {}; for (var j = 0; j < cols.length; j++) o[cols[j]] = data[i][j]; out.push(o); }
  return out;
}
function findRow_(name, col, value) {
  var cols = cols_(name), idx = cols.indexOf(col), data = sheet_(name).getDataRange().getValues();
  for (var i = 1; i < data.length; i++) if (String(data[i][idx]) === String(value)) { var o = {}; for (var j = 0; j < cols.length; j++) o[cols[j]] = data[i][j]; return { row: i + 1, obj: o }; }
  return null;
}
function appendRow_(name, obj) { var sh = sheet_(name), cols = cols_(name); sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([cols.map(function (c) { return cell_(obj[c]); })]); }
function updateRow_(name, row, obj) { var cols = cols_(name); sheet_(name).getRange(row, 1, 1, cols.length).setValues([cols.map(function (c) { return cell_(obj[c]); })]); }
function deleteWhere_(name, col, value) {
  var sh = sheet_(name), idx = cols_(name).indexOf(col), data = sh.getDataRange().getValues(), n = 0;
  for (var i = data.length - 1; i >= 1; i--) if (String(data[i][idx]) === String(value)) { sh.deleteRow(i + 1); n++; }
  return n;
}
function cell_(v) { return v === undefined || v === null ? '' : v; }
function merge_(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = b[k]; }); return o; }
function truthy_(v) { return v === true || v === 'TRUE' || v === 'true'; }
function log_(pid, action, detail) { try { appendRow_('_log', { at: now_(), profile_id: pid, action: action, detail: String(detail || '').slice(0, 200) }); } catch (e) {} }
function withLock_(fn) { var lock = LockService.getScriptLock(); lock.waitLock(20000); try { return fn(); } finally { lock.releaseLock(); } }
function hash_(s) { var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8); return b.map(function (x) { return ((x + 256) % 256).toString(16).padStart(2, '0'); }).join(''); }
function now_() { return new Date().toISOString(); }
function isoDay_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
