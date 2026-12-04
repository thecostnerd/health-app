/**
 * Health & Nutrition App — Google Apps Script backend.
 * Storage: the Google Sheet this script is bound to (one tab per table).
 * Every request after sign-in carries a session token; all reads and writes are scoped to that token's profile.
 */

var API_VERSION = 3;   // v0.12: foods.icon, reminders.by, remindList/remindSave. v0.11: badges tab, profiles.prefs, reminders.meal/smart, stress_daily.still_hr, together
var SESSION_DAYS = 180;
var MAX_FAILED = 5;
var LOCK_MINUTES = 15;
var BACKUP_FOLDER = 'Health App Backups';
var BACKUPS_KEPT = 14;

var SCHEMA = {
  profiles: ['id', 'profile_id', 'name', 'dob', 'sex', 'height_cm', 'activity', 'goal', 'units', 'theme', 'accent', 'dash', 'avatar', 'favs', 'cal_card', 'cal_arc', 'prefs', 'created_at', 'updated_at', 'deleted', 'server_at'],
  targets: ['id', 'profile_id', 'effective_from', 'kcal', 'p', 'c', 'f', 'fib', 'steps', 'water_ml', 'sleep_min', 'goal_kg', 'src', 'updated_at', 'deleted', 'server_at'],
  foods: ['id', 'profile_id', 'name', 'kind', 'ref_qty', 'ref_unit', 'kcal', 'p', 'c', 'f', 'fib', 'sugar', 'satfat', 'sodium', 'piece_g', 'tbsp_g', 'tsp_g', 'cup_g', 'custom_name', 'custom_g', 'origin', 'barcode', 'fav', 'recipe_json', 'icon', 'updated_at', 'deleted', 'server_at'],
  diary: ['id', 'profile_id', 'date', 'meal', 'food_id', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'origin', 'plan_id', 'logged_at', 'updated_at', 'deleted', 'server_at'],
  weights: ['id', 'profile_id', 'date', 'kg', 'note', 'updated_at', 'deleted', 'server_at'],
  measures: ['id', 'profile_id', 'date', 'site', 'value', 'updated_at', 'deleted', 'server_at'],
  water: ['id', 'profile_id', 'date', 'time', 'ml', 'updated_at', 'deleted', 'server_at'],
  reminders: ['id', 'profile_id', 'title', 'category', 'time', 'days', 'start', 'end', 'enabled', 'meal', 'smart', 'by', 'updated_at', 'deleted', 'server_at'],
  activity_daily: ['id', 'profile_id', 'date', 'source', 'steps', 'distance_m', 'active_kcal', 'exercise_min', 'synced_at', 'updated_at', 'deleted', 'server_at'],
  sleep_daily: ['id', 'profile_id', 'date', 'source', 'asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min', 'bed_at', 'wake_at', 'synced_at', 'updated_at', 'deleted', 'server_at'],
  // v0.10: Chichay Stress Score per day (worked out on the phone from heart rate, steps and sleep times)
  stress_daily: ['id', 'profile_id', 'date', 'source', 'score', 'day_score', 'night_score', 'rest_min', 'low_min', 'med_min', 'high_min', 'active_min', 'blocks', 'rhr', 'sleep_hr', 'base_rhr', 'base_sleep_hr', 'baseline_days', 'still_hr', 'synced_at', 'updated_at', 'deleted', 'server_at'],
  // v0.10: meal plan items; eaten items are linked from diary.plan_id
  meal_plan: ['id', 'profile_id', 'date', 'meal', 'food_id', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'status', 'updated_at', 'deleted', 'server_at'],
  // v0.11: one row per badge level earned (yearly badges: level = the year). Never deleted by the app.
  badges: ['id', 'profile_id', 'key', 'level', 'earned_at', 'updated_at', 'deleted', 'server_at']
};
var PRIVATE = {
  _auth: ['profile_id', 'salt', 'pin_hash', 'failed', 'locked_until', 'updated_at'],
  _sessions: ['token_hash', 'profile_id', 'created', 'expires', 'device'],
  _log: ['at', 'profile_id', 'action', 'detail'],
  _push: ['endpoint', 'profile_id', 'p256dh', 'auth', 'device', 'created_at', 'last_ok']
};

// Validation: numeric fields with allowed ranges. Anything else is a string (max 500 chars; recipe_json/dash/units 50,000; avatar 45,000).
var NUM = {
  height_cm: [50, 260], activity: [1, 2.5], ref_qty: [0.001, 100000], kcal: [0, 100000], p: [0, 10000], c: [0, 10000], f: [0, 10000], fib: [0, 10000], sugar: [0, 10000], satfat: [0, 10000], sodium: [0, 100000],
  piece_g: [0, 100000], tbsp_g: [0, 1000], tsp_g: [0, 1000], cup_g: [0, 5000], custom_g: [0, 100000], qty: [0, 100000], grams: [0, 100000],
  steps: [0, 200000], water_ml: [0, 20000], sleep_min: [0, 1440], goal_kg: [20, 400], kg: [20, 400], value: [0, 1000], ml: [1, 10000],
  distance_m: [0, 500000], active_kcal: [0, 20000], exercise_min: [0, 1440], asleep_min: [0, 1440], deep_min: [0, 1440], rem_min: [0, 1440], light_min: [0, 1440], awake_min: [0, 1440],
  score: [0, 100], day_score: [0, 100], night_score: [0, 100], rest_min: [0, 1440], low_min: [0, 1440], med_min: [0, 1440], high_min: [0, 1440], active_min: [0, 1440],
  rhr: [20, 250], sleep_hr: [20, 250], base_rhr: [20, 250], base_sleep_hr: [20, 250], baseline_days: [0, 1000], still_hr: [20, 250], level: [0, 3000]
};
var BOOL = { deleted: 1, fav: 1, enabled: 1, smart: 1 };
var DATE_FIELDS = { date: 1, dob: 1, effective_from: 1, start: 1, end: 1 };
var ENUMS = { kind: ['prepared', 'ingredient'], ref_unit: ['g', 'ml'], sex: ['male', 'female', ''], meal: ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Other'], status: ['planned', 'eaten', 'skipped'] };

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
  // Called by the notification Worker on a schedule, with the shared PUSH_SECRET instead of a profile session.
  if (a === 'pushDue' || a === 'pushResult') {
    if (!pushSecretOk_(req.secret)) return { ok: false, error: 'forbidden' };
    return withLock_(function () { return a === 'pushDue' ? pushDue_(new Date()) : pushResult_(req); });
  }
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
  if (a === 'together') return together_(s.profile_id);
  if (a === 'remindList') return remindList_(s.profile_id);
  if (a === 'remindSave') return withLock_(function () { return remindSave_(s.profile_id, req.reminder, String(req.to || '')); });
  if (a === 'logout') return withLock_(function () { return logout_(req.token); });
  if (a === 'changePin') return withLock_(function () { return changePin_(s.profile_id, req.oldPin, req.newPin); });
  if (a === 'deleteMyData') return withLock_(function () { return deleteMyData_(s.profile_id, req.pin); });
  if (a === 'foodSearch') return foodSearch_(req.q, req.source);
  if (a === 'photoEstimate') return photoEstimate_(req.image, req.hint);
  if (a === 'scaleRead') return scaleRead_(req.image);
  if (a === 'pushConfig') { var pp = PropertiesService.getScriptProperties(); return { ok: true, publicKey: pp.getProperty('VAPID_PUBLIC') || '', worker: !!pp.getProperty('WORKER_URL') }; }
  if (a === 'pushSubscribe') return withLock_(function () { return pushSubscribe_(s.profile_id, req.sub, req.device); });
  if (a === 'pushUnsubscribe') return withLock_(function () { return { ok: true, removed: deleteWhere_('_push', 'endpoint', String(req.endpoint || '')) }; });
  // Queue the test inside the lock, but call the Worker after releasing it: the Worker immediately calls back
  // (pushDue), which needs the same lock.
  if (a === 'pushTest') { var qt = withLock_(function () { return pushQueueTest_(s.profile_id); }); return qt.ok ? pushKickWorker_() : qt; }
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
    // A tab whose columns are older than this Code.gs (setup not run yet) would get values in the wrong columns: refuse instead.
    if (!headerOk_(data[0], cols)) { list.forEach(function (raw) { rejected.push({ table: table, id: raw && raw.id, reason: 'run_setup' }); }); return; }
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

function headerOk_(head, cols) { head = head || []; for (var i = 0; i < cols.length; i++) if (String(head[i] || '') !== cols[i]) return false; return true; }
function pull_(profileId, since) {
  var out = {}, t = now_();
  Object.keys(SCHEMA).forEach(function (table) {
    var sh = ss_().getSheetByName(table);
    if (!sh || !headerOk_(sh.getRange(1, 1, 1, SCHEMA[table].length).getValues()[0], SCHEMA[table])) { out[table] = []; return; }   // run setup
    out[table] = rows_(table).filter(function (r) { return (SHARED[table] || r.profile_id === profileId) && (!since || String(r.server_at) > since); }).map(parseRow_);
  });
  return { ok: true, rows: out, serverTime: t };
}

// ---------------- v0.12 Reminders for someone else in the household ----------------
// A reminder set for another profile is stored as that profile's row (so their phone schedules it) with by = the sender.
// Only the sender can change or delete it through remindSave; the recipient can still switch it off on their side.
function prefsOf_(p) { try { return JSON.parse(String(p.prefs || '{}')) || {}; } catch (e) { return {}; } }
function allowsOthers_(p) { return prefsOf_(p).fromOthers !== false; }
function remindList_(pid) {
  var profs = rows_('profiles').filter(function (p) { return !truthy_(p.deleted) && String(p.id) !== pid; });
  var tz = Session.getScriptTimeZone(), hm = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'HH:mm') : String(v || '').slice(0, 5); }, dd = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || ''); };
  var sent = rows_('reminders').filter(function (r) { return String(r.by) === pid && String(r.profile_id) !== pid && !truthy_(r.deleted); }).map(function (r) {
    return { id: r.id, profile_id: String(r.profile_id), title: r.title, category: r.category, time: hm(r.time), days: String(r.days || '1111111'), start: dd(r.start), end: dd(r.end), enabled: truthy_(r.enabled), meal: r.meal || '', smart: truthy_(r.smart), by: pid };
  });
  return { ok: true, people: profs.map(function (p) { return { id: String(p.id), name: p.name, allows: allowsOthers_(p) }; }), sent: sent };
}
function remindSave_(pid, raw, to) {
  var target = rows_('profiles').filter(function (p) { return String(p.id) === to && !truthy_(p.deleted); })[0];
  if (!target || to === pid) return { ok: false, error: 'no_profile' };
  if (!allowsOthers_(target) && !(raw && raw.deleted)) return { ok: false, error: 'not_allowed' };
  var old = rows_('reminders').filter(function (r) { return String(r.id) === String(raw && raw.id); })[0];
  if (old && (String(old.by) !== pid || String(old.profile_id) !== to)) return { ok: false, error: 'forbidden' };
  var row = {}; Object.keys(raw || {}).forEach(function (k) { row[k] = raw[k]; }); row.by = pid;
  var r = push_(to, { reminders: [row] });
  return r.rejected && r.rejected.length ? { ok: false, error: r.rejected[0].reason } : { ok: true };
}

// ---------------- v0.11 Together badges ----------------
// Counts days for the shared badges between this profile and every other profile that also turned on "Shared badges".
// Only counts leave the server: never another profile's food, calories or steps.
function together_(pid) {
  var tz = Session.getScriptTimeZone(), day = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || '').slice(0, 10); };
  var prefs = function (p) { try { return JSON.parse(String(p.prefs || '{}')) || {}; } catch (e) { return {}; } };
  var profs = rows_('profiles').filter(function (p) { return !truthy_(p.deleted); });
  var me = profs.filter(function (p) { return String(p.id) === pid; })[0];
  if (!me || !prefs(me).together) return { ok: true, counts: null, partners: 0 };
  var partners = profs.filter(function (p) { return String(p.id) !== pid && prefs(p).together; }).map(function (p) { return String(p.id); });
  var counts = { tandem: 0, team: 0, sabay: 0, lakadtayo: 0 };
  if (!partners.length) return { ok: true, counts: counts, partners: 0 };
  var ids = [pid].concat(partners), kcal = {}, dishes = {}, steps = {}, tg = {};
  rows_('diary').forEach(function (r) { var p = String(r.profile_id); if (ids.indexOf(p) < 0 || truthy_(r.deleted)) return; var k = p + '|' + day(r.date); kcal[k] = (kcal[k] || 0) + (Number(r.kcal) || 0); (dishes[k] = dishes[k] || {})[r.food_id ? 'f:' + r.food_id : 'n:' + String(r.name || '').toLowerCase().trim()] = 1; });
  rows_('activity_daily').forEach(function (r) { var p = String(r.profile_id); if (ids.indexOf(p) < 0 || truthy_(r.deleted) || r.steps === '' || r.steps == null) return; var k = p + '|' + day(r.date); steps[k] = Math.max(steps[k] || 0, Number(r.steps) || 0); });
  rows_('targets').forEach(function (r) { var p = String(r.profile_id); if (ids.indexOf(p) < 0 || truthy_(r.deleted)) return; (tg[p] = tg[p] || []).push({ from: day(r.effective_from), kcal: Number(r.kcal) || 2000, steps: Number(r.steps) || 8000 }); });
  Object.keys(tg).forEach(function (p) { tg[p].sort(function (a, b) { return a.from < b.from ? -1 : 1; }); });
  var tOn = function (p, d) { var l = tg[p] || [], r = null; for (var i = 0; i < l.length; i++) if (l[i].from <= d) r = l[i]; return r || l[0] || { kcal: 2000, steps: 8000 }; };
  var onTrack = function (p, d) { var v = kcal[p + '|' + d]; if (v == null) return false; var r = v / tOn(p, d).kcal; return r >= 0.85 && r <= 1.03; };
  var stepOk = function (p, d) { var v = steps[p + '|' + d]; return v != null && v >= tOn(p, d).steps; };
  var myDays = Object.keys(kcal).filter(function (k) { return k.indexOf(pid + '|') === 0; }).map(function (k) { return k.slice(pid.length + 1); });
  var stepDays = Object.keys(steps).filter(function (k) { return k.indexOf(pid + '|') === 0; }).map(function (k) { return k.slice(pid.length + 1); });
  myDays.forEach(function (d) {
    var both = partners.filter(function (q) { return kcal[q + '|' + d] != null; });
    if (!both.length) return;
    counts.tandem++;
    if (onTrack(pid, d) && both.some(function (q) { return onTrack(q, d); })) counts.team++;
    var mine = dishes[pid + '|' + d] || {};
    if (both.some(function (q) { var th = dishes[q + '|' + d] || {}; return Object.keys(mine).some(function (k) { return k !== 'n:' && th[k]; }); })) counts.sabay++;
  });
  stepDays.forEach(function (d) { if (stepOk(pid, d) && partners.some(function (q) { return stepOk(q, d); })) counts.lakadtayo++; });
  return { ok: true, counts: counts, partners: partners.length };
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
  var t = now_(), changes = {}, report = [];
  // Days rebuilt from raw Health records (steps_samples / sleep_samples). Each record carries its own local time, so
  // the result never depends on the Apps Script project's time zone, and past days are repaired when re-sent.
  var fromSamples = healthSamples_(req.steps_samples, req.sleep_samples);
  var phoneFirst = /iphone|phone/i.test(String(req.steps_priority || ''));
  if (fromSamples.error) return { ok: false, error: fromSamples.error, received: fromSamples.received || '' };
  if (!req.date && fromSamples.today) day = fromSamples.today;
  // "In the last N days" starts at this time N days ago, so the oldest day in the records is only partly covered:
  // skip it (when more than one day was sent). Days after the phone's "today" are ignored.
  var trim = function (o) { var ks = Object.keys(o).sort(); if (ks.length > 1) delete o[ks[0]]; Object.keys(o).forEach(function (d) { if (d > day) delete o[d]; }); };
  trim(fromSamples.steps); trim(fromSamples.sleep);
  var act = { id: 'act-shortcut-' + pid + '-' + day, date: day, source: 'shortcut', steps: num(req.steps), distance_m: num(req.distance_m), active_kcal: num(req.active_kcal), exercise_min: num(req.exercise_min), synced_at: t, updated_at: t, deleted: false };
  if ([act.steps, act.distance_m, act.active_kcal, act.exercise_min].some(function (v) { return v !== null; })) changes.activity_daily = [act];
  var sd = /^\d{4}-\d{2}-\d{2}$/.test(String(req.sleep_date || '')) ? String(req.sleep_date) : day;
  var sl = { id: 'slp-shortcut-' + pid + '-' + sd, date: sd, source: 'shortcut', asleep_min: num(req.asleep_min), deep_min: num(req.deep_min), rem_min: num(req.rem_min), light_min: num(req.core_min !== undefined ? req.core_min : req.light_min), awake_min: num(req.awake_min), synced_at: t, updated_at: t, deleted: false };
  // Double-counting guards. 1) A list of sleep periods ("start/end" per line) is merged so overlapping records
  // (Watch + iPhone, or a stage inside an "asleep" block) count once. 2) If stages are sent, asleep = deep + REM + core.
  var spans = sleepSpans_(req.sleep_spans);
  if (spans) { sl.asleep_min = spans.minutes; if (spans.bed) sl.bed_at = spans.bed; if (spans.wake) sl.wake_at = spans.wake; }
  var stages = [sl.deep_min, sl.rem_min, sl.light_min].filter(function (v) { return v !== null && !isNaN(v); });
  if (stages.length) { var st = stages.reduce(function (a, b) { return a + b; }, 0); if (st > 0 && (sl.asleep_min === null || isNaN(sl.asleep_min) || sl.asleep_min > st)) sl.asleep_min = st; }
  if (sl.asleep_min !== null && !isNaN(sl.asleep_min) && sl.asleep_min > 1200) return { ok: false, error: 'sleep_too_long', field: 'sleep_daily', received: String(sl.asleep_min) + ' minutes. The Shortcut is probably adding up overlapping sleep records; see the setup steps in the app.' };
  if (sl.asleep_min !== null) changes.sleep_daily = [sl];
  // Merge the rebuilt days in, keeping any other values already saved for those days (active energy etc.).
  Object.keys(fromSamples.steps).forEach(function (d) {
    var id = 'act-shortcut-' + pid + '-' + d, cur = (changes.activity_daily || []).filter(function (x) { return x.id === id; })[0];
    if (!cur) { var ex = existingRow_('activity_daily', id, pid) || {}; var keep = function (k) { var v = ex[k]; return v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v); };
      cur = { id: id, date: d, source: 'shortcut', steps: null, distance_m: keep('distance_m'), active_kcal: keep('active_kcal'), exercise_min: keep('exercise_min') }; changes.activity_daily = (changes.activity_daily || []).concat([cur]); }
    var sx = fromSamples.steps[d], used = phoneFirst ? sx.alt : sx.total;
    cur.steps = used; cur.synced_at = t; cur.updated_at = t; cur.deleted = false;
    var bySrc = (fromSamples.stepSources || {})[d] || {};
    report.push(d + ': ' + used + ' steps saved (' + (phoneFirst ? 'iPhone first' : 'Watch first') + ') · Watch ' + sx.watch + ' + other ' + sx.phone + ' · split method ' + sx.split + ' · iPhone first ' + sx.alt + ' · raw by source: ' + Object.keys(bySrc).map(function (k) { return k + ' ' + Math.round(bySrc[k]); }).join(', '));
  });
  Object.keys(fromSamples.sleep).forEach(function (d) {
    var n = fromSamples.sleep[d], id = 'slp-shortcut-' + pid + '-' + d;
    var row = { id: id, date: d, source: 'shortcut', asleep_min: n.asleep, deep_min: n.deep, rem_min: n.rem, light_min: n.core, awake_min: n.awake, bed_at: n.bed, wake_at: n.wake, synced_at: t, updated_at: t, deleted: false };
    changes.sleep_daily = (changes.sleep_daily || []).filter(function (x) { return x.id !== id; }).concat([row]);
    report.push(d + ': slept ' + Math.floor(n.asleep / 60) + ' h ' + ('0' + (n.asleep % 60)).slice(-2) + ' m from ' + n.from);
  });
  if (fromSamples.sleepInfo) report.push(fromSamples.sleepInfo);
  // Smart-scale readings from Apple Health (e.g. Eufy): one row per weigh-in; deleted readings stay deleted.
  var scale = scaleSamples_(pid, req.weight_samples, req.fat_samples, req.lean_samples, t);
  if (scale.error) return { ok: false, error: scale.error, received: scale.received || '' };
  if (scale.weights.length) changes.weights = scale.weights;
  if (scale.measures.length) changes.measures = scale.measures;
  if (scale.info) report.push(scale.info);
  if (!changes.activity_daily && !changes.sleep_daily && !changes.weights && !changes.measures) return { ok: false, error: 'nothing_to_save', summary: report.join('\n') };
  var r = push_(pid, changes);
  if (r.rejected.length) {
    var bad = String(r.rejected[0].reason || ''), key = bad.split(':')[1] || '';
    return { ok: false, error: bad, field: r.rejected[0].table, received: key ? String(req[key] === undefined ? '' : req[key]).slice(0, 60) : '' };
  }
  return { ok: true, saved: r.accepted.length, date: day, summary: report.length ? report.join('\n') : undefined };
}


/** All rows of a table for one profile, deleted ones included (they are tombstones). */
function rowsOf_(table, pid) {
  var sh = sheet_(table), cols = SCHEMA[table], data = sh.getDataRange().getValues(), out = [];
  for (var i = 1; i < data.length; i++) if (String(data[i][1]) === pid) { var o = {}; cols.forEach(function (c, j) { o[c] = data[i][j]; }); o.deleted = o.deleted === true || o.deleted === 'TRUE' || o.deleted === 'true'; o.date = o.date instanceof Date ? Utilities.formatDate(o.date, 'UTC', 'yyyy-MM-dd') : String(o.date); out.push(o); }
  return out;
}

/**
 * Scale readings: weight_samples / fat_samples / lean_samples, one "start|end|value|source" line per reading
 * (start in ISO 8601 with time). Readings taken at the same moment share an id stamp. Rows already deleted in the
 * app are skipped (so they never come back), and a reading that matches a weight or body fat you typed by hand
 * that day (within 0.2 kg / 0.3 %) is skipped as a duplicate.
 */
function scaleSamples_(pid, wRaw, fRaw, lRaw, t) {
  var out = { weights: [], measures: [], info: '' };
  if ([wRaw, fRaw, lRaw].every(function (x) { return x === undefined || x === null || x === ''; })) return out;
  var by = {}, bad = null;
  var read = function (raw, field) {
    if (raw === undefined || raw === null || raw === '') return;
    (Array.isArray(raw) ? raw : String(raw).split(/[\r\n]+/)).forEach(function (line) {
      line = String(line || '').trim(); if (!line || bad) return;
      var f = line.split('|').map(function (x) { return x.trim(); }), m = f[0] && f[0].match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
      var v = Number(String(f[2] || '').replace(/[^\d.\-]/g, ''));
      if (f.length < 3 || !m || !parseIso_(f[0]) || !isFinite(v)) { bad = { error: field + '_samples_format', received: line.slice(0, 80) }; return; }
      if (field === 'weight' && /lb/i.test(f[2])) v = v * 0.45359237;
      var ts = m[1] + m[2] + m[3] + m[4] + m[5] + (m[6] || '00');
      by[ts] = by[ts] || { ts: ts, date: m[1] + '-' + m[2] + '-' + m[3], src: f.slice(3).join('|') }; by[ts][field] = v;
    });
  };
  read(wRaw, 'weight'); read(fRaw, 'fat'); read(lRaw, 'lean');
  if (bad) return bad;
  var ws = rowsOf_('weights', pid), ms = rowsOf_('measures', pid), byId = {};
  ws.concat(ms).forEach(function (r) { byId[String(r.id)] = r; });
  var synced = function (id) { return /^[wm]-(hk|hc|ahk)-/.test(String(id)); };
  var manualW = ws.filter(function (w) { return !w.deleted && !synced(w.id); }), manualF = ms.filter(function (m) { return !m.deleted && !synced(m.id) && m.site === 'body_fat'; });
  var added = 0, skippedDel = 0, skippedMan = 0;
  var consider = function (list, row, field, nearManual) {
    var old = byId[row.id];
    if (old && old.deleted) { skippedDel++; return; }
    if (!old && nearManual) { skippedMan++; return; }
    if (old && Math.abs(Number(old[field]) - Number(row[field])) < 1e-6) return;
    row.updated_at = t; row.deleted = false; list.push(row); added++;
  };
  Object.keys(by).sort().forEach(function (ts) {
    var r = by[ts], note = ('Scale' + (r.src ? ' · ' + r.src : '')).slice(0, 120);
    if (r.weight !== undefined && r.weight >= 20 && r.weight <= 400) {
      var kg = Math.round(r.weight * 100) / 100;
      consider(out.weights, { id: 'w-hk-' + pid + '-' + ts, date: r.date, kg: kg, note: note }, 'kg', manualW.some(function (w) { return w.date === r.date && Math.abs(Number(w.kg) - kg) < 0.2; }));
    }
    if (r.fat !== undefined) {
      var bf = Math.round((r.fat <= 1 ? r.fat * 100 : r.fat) * 10) / 10;
      if (bf > 0 && bf < 80) consider(out.measures, { id: 'm-hk-' + pid + '-bf-' + ts, date: r.date, site: 'body_fat', value: bf }, 'value', manualF.some(function (m) { return m.date === r.date && Math.abs(Number(m.value) - bf) < 0.3; }));
    }
    if (r.lean !== undefined && r.lean > 5 && r.lean < 300) consider(out.measures, { id: 'm-hk-' + pid + '-lean-' + ts, date: r.date, site: 'lean', value: Math.round(r.lean * 10) / 10 }, 'value', false);
  });
  out.info = 'Scale: ' + Object.keys(by).length + ' weigh-ins received, ' + added + ' new or changed' + (skippedDel ? ', ' + skippedDel + ' you deleted left out' : '') + (skippedMan ? ', ' + skippedMan + ' already typed in by hand' : '');
  return out;
}

/** Reads one existing row (as an object) so a partial update can keep the other fields. */
function existingRow_(table, id, pid) {
  var sh = sheet_(table), cols = SCHEMA[table], data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) if (String(data[i][0]) === id && String(data[i][1]) === pid) {
    var o = {}; cols.forEach(function (c, j) { o[c] = data[i][j] === '' ? null : data[i][j]; }); return o;
  }
  return null;
}

/**
 * Rebuilds daily steps and nightly sleep from raw Health records the way the Health app does, so records written by
 * both the iPhone and the Apple Watch are counted once.
 * Each record is one line: start | end | value | source   (start/end in ISO 8601 with time, e.g. 2026-12-02T07:15:00+08:00)
 * Steps: Watch records count in full; iPhone (or other app) records only count for the part of their time not covered
 * by any Watch record. Sleep: "In Bed" and "Awake" are ignored; if the Watch recorded that night, only Watch records
 * are used; overlapping periods are merged; the night belongs to the day you woke up (cut-off 6 pm).
 */
function healthSamples_(stepsRaw, sleepRaw) {
  var out = { steps: {}, sleep: {}, today: null };
  var parseLines = function (raw, kind) {
    if (raw === undefined || raw === null || raw === '') return [];
    var items = Array.isArray(raw) ? raw : String(raw).split(/[\r\n]+/), recs = [];
    for (var i = 0; i < items.length; i++) {
      var line = String(items[i] || '').trim(); if (!line) continue;
      var f = line.split('|').map(function (x) { return x.trim(); });
      if (f.length < 3) return { bad: line };
      var a = parseIso_(f[0]), b = parseIso_(f[1]);
      if (!a || !b) return { bad: line };
      recs.push({ a: a.ms, b: Math.max(b.ms, a.ms), off: a.off, day: a.day, endDay: b.day, endHour: b.hour, value: f[2], src: f.slice(3).join('|'), watch: /watch/i.test(f.slice(3).join('|')) });
    }
    return recs;
  };
  var st = parseLines(stepsRaw), sl = parseLines(sleepRaw);
  if (st.bad) return { error: 'steps_samples_format', received: String(st.bad).slice(0, 80) };
  if (sl.bad) return { error: 'sleep_samples_format', received: String(sl.bad).slice(0, 80) };
  var union = function (iv) {
    iv = iv.slice().sort(function (x, y) { return x[0] - y[0]; }); var m = [];
    iv.forEach(function (x) { if (m.length && x[0] <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], x[1]); else m.push([x[0], x[1]]); });
    return m;
  };
  var covered = function (merged, a, b) { var c = 0; merged.forEach(function (x) { c += Math.max(0, Math.min(b, x[1]) - Math.max(a, x[0])); }); return c; };
  // Health-style merge: cut time into slices at every record edge and at local midnight; in each slice use only the
  // top-ranked device that recorded steps then (its records prorated to the slice). Done both ways (Watch first,
  // iPhone first) because the Health app follows your own Data Sources order.
  var recs = [];
  st.forEach(function (r) { var n = Number(String(r.value).replace(/[^\d.\-]/g, '')); if (!isFinite(n)) return; r.n = n; recs.push(r); if (!out.today || r.day > out.today) out.today = r.day; });
  var dayOf = function (ms, off) { return new Date(ms + off * 60000).toISOString().slice(0, 10); };
  // Every source gets its own rank (Watch, then iPhones, then other apps; ties by name), so in any moment only ONE
  // source counts, like the Health app, even when an iPhone and a third-party app both recorded the same walk.
  var tier = function (src, watchFirst) { var w = /watch/i.test(src), ph = /iphone|\bip ?\d|ipad/i.test(src); return w ? (watchFirst ? 0 : 1) : ph ? (watchFirst ? 1 : 0) : 2; };
  var srcNames = {}; recs.forEach(function (r) { srcNames[r.src || '(no source)'] = 1; });
  var srcList = Object.keys(srcNames).sort();
  out.stepSources = {};
  recs.forEach(function (r) { var d = r.day, k = r.src || '(no source)'; out.stepSources[d] = out.stepSources[d] || {}; out.stepSources[d][k] = (out.stepSources[d][k] || 0) + r.n; });
  // strict: a record that overlaps a higher-ranked source's record at all is dropped whole (its steps were most likely
  // taken during that overlap, which the higher-ranked source already counted).
  var merge = function (watchFirst, strict) {
    var rank = function (r) { var k = r.src || '(no source)'; return tier(k, watchFirst) * 1000 + srcList.indexOf(k); };
    var cuts = {}, res = {};
    var use = strict ? recs.filter(function (r) { return !recs.some(function (q) { return rank(q) < rank(r) && q.a < r.b && q.b > r.a; }); }) : recs;
    use.forEach(function (r) {
      cuts[r.a] = 1; cuts[r.b] = 1;
      for (var d = dayOf(r.a, r.off); ; ) { var mid = Date.parse(d + 'T00:00:00Z') + 864e5 - r.off * 60000; if (mid >= r.b) break; if (mid > r.a) cuts[mid] = 1; d = dayOf(mid, r.off); }
    });
    var ts = Object.keys(cuts).map(Number).sort(function (x, y) { return x - y; });
    for (var i = 0; i + 1 < ts.length; i++) {
      var t0 = ts[i], t1 = ts[i + 1], on = use.filter(function (r) { return r.b > r.a && r.a <= t0 && r.b >= t1; });
      if (!on.length) continue;
      var best = Math.min.apply(null, on.map(rank));
      on.filter(function (r) { return rank(r) === best; }).forEach(function (r) {
        var d = dayOf(t0, r.off), v = r.n * (t1 - t0) / (r.b - r.a);
        res[d] = res[d] || { total: 0, watch: 0, phone: 0 }; res[d].total += v; res[d][r.watch ? 'watch' : 'phone'] += v;
      });
    }
    use.filter(function (r) { return r.b <= r.a; }).forEach(function (r) {   // instant records: count unless a higher-ranked device covers that moment
      var higher = use.some(function (q) { return q.b > q.a && q.a <= r.a && q.b >= r.a && rank(q) < rank(r); });
      if (higher) return; var d = dayOf(r.a, r.off); res[d] = res[d] || { total: 0, watch: 0, phone: 0 }; res[d].total += r.n; res[d][r.watch ? 'watch' : 'phone'] += r.n;
    });
    Object.keys(res).forEach(function (d) { ['total', 'watch', 'phone'].forEach(function (k) { res[d][k] = Math.round(res[d][k]); }); });
    return res;
  };
  if (recs.length) {
    var ws = merge(true, true), wp = merge(true, false), pf = merge(false, true), days = {};
    [ws, wp, pf].forEach(function (m) { Object.keys(m).forEach(function (d) { days[d] = 1; }); });
    Object.keys(days).forEach(function (d) { out.steps[d] = { total: ws[d] ? ws[d].total : 0, watch: ws[d] ? ws[d].watch : 0, phone: ws[d] ? ws[d].phone : 0, split: wp[d] ? wp[d].total : 0, alt: pf[d] ? pf[d].total : 0 }; });
  }
  // sleep: keep asleep records, group into nights by wake-up day (records ending after 6 pm belong to the next day)
  var nights = {};
  if (sleepRaw !== undefined && sleepRaw !== null) {
    var vals = {}, srcs = {};
    sl.forEach(function (r) { vals[String(r.value)] = (vals[String(r.value)] || 0) + 1; srcs[String(r.src) || '(no source)'] = 1; });
    out.sleepInfo = 'Sleep records received: ' + sl.length + (sl.length ? ' · values: ' + Object.keys(vals).map(function (k) { return k + ' ×' + vals[k]; }).join(', ') + ' · sources: ' + Object.keys(srcs).join(', ') : (String(sleepRaw).trim() ? ' (lines could not be read: ' + String(sleepRaw).slice(0, 60) + ')' : ' (SleepLines was empty)'));
  }
  sl.forEach(function (r) {
    var v = String(r.value).toLowerCase();
    if (/in ?bed|inbed|awake/.test(v) && !/asleep/.test(v)) { if (/awake/.test(v)) r.awake = true; else return; }
    var key = r.endHour >= 18 ? nextDay_(r.endDay) : r.endDay;
    (nights[key] = nights[key] || []).push(r);
  });
  Object.keys(nights).forEach(function (d) {
    var all = nights[d], hasWatch = all.some(function (r) { return r.watch && !r.awake; });
    var use = all.filter(function (r) { return !hasWatch || r.watch; });
    var asleep = use.filter(function (r) { return !r.awake; });
    if (!asleep.length) return;
    var mins = function (list) { return Math.round(union(list.map(function (r) { return [r.a, r.b]; })).reduce(function (a, x) { return a + x[1] - x[0]; }, 0) / 60000); };
    var stage = function (re) { var l = asleep.filter(function (r) { return re.test(String(r.value).toLowerCase()); }); return l.length ? mins(l) : null; };
    var n = { asleep: mins(asleep), deep: stage(/deep/), rem: stage(/rem/), core: stage(/core|light/), awake: use.some(function (r) { return r.awake; }) ? mins(use.filter(function (r) { return r.awake; })) : null,
      bed: '', wake: '', from: hasWatch ? 'Apple Watch' : 'iPhone/other' };
    var blk = mainBlock_(asleep.map(function (r) { return [r.a, r.b]; })); n.bed = new Date(blk[0]).toISOString(); n.wake = new Date(blk[1]).toISOString();
    if (n.asleep > 1200) return;
    out.sleep[d] = n;
  });
  return out;
}
/** v0.10.2: the main sleep block of a night: sleep periods less than 2 h apart are joined, and the block with the most
 *  sleep is kept, so a nap or a stray record doesn't stretch bed and wake times (used by the Sleep Score's Regularity). */
function mainBlock_(iv) {
  iv = iv.slice().sort(function (x, y) { return x[0] - y[0]; });
  var blocks = [], cur = null;
  iv.forEach(function (x) { if (cur && x[0] - cur.e <= 2 * 3600e3) { cur.e = Math.max(cur.e, x[1]); cur.list.push(x); } else { cur = { s: x[0], e: x[1], list: [x] }; blocks.push(cur); } });
  var best = null, bestMin = -1;
  var merged = function (list) { var t = 0, c = null; list.forEach(function (x) { if (c && x[0] <= c[1]) c[1] = Math.max(c[1], x[1]); else { if (c) t += c[1] - c[0]; c = x.slice(); } }); return c ? t + c[1] - c[0] : 0; };
  blocks.forEach(function (b) { var m = merged(b.list); if (m > bestMin) { bestMin = m; best = b; } });
  return [best.s, best.e];
}
/** "2026-12-02T07:15:00+08:00" → ms plus the local day/hour as written (the phone's own time zone). */
function parseIso_(s) {
  var m = String(s).match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+\-]\d{2}:?\d{2})?$/);
  if (!m) return null;
  var tz = m[5] || 'Z'; if (/^[+\-]\d{4}$/.test(tz)) tz = tz.slice(0, 3) + ':' + tz.slice(3);
  var ms = Date.parse(m[1] + 'T' + m[2] + ':' + m[3] + ':' + (m[4] || '00') + (tz === 'Z' ? 'Z' : tz));
  var off = tz === 'Z' ? 0 : (tz[0] === '-' ? -1 : 1) * (Number(tz.slice(1, 3)) * 60 + Number(tz.slice(4, 6)));
  return isNaN(ms) ? null : { ms: ms, day: m[1], hour: Number(m[2]), off: off };
}
function nextDay_(d) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }

/** Parses "start/end" pairs (one per line or a list) and returns merged asleep minutes plus first bedtime and last wake time. */
function sleepSpans_(v) {
  if (v === undefined || v === null || v === '') return null;
  var items = Array.isArray(v) ? v : String(v).split(/[\r\n;]+/), iv = [];
  items.forEach(function (it) {
    var parts = String(it).split(/\s*(?:\/|\s\u2013\s|\s-\s|\|)\s*/);
    if (parts.length < 2) return;
    var a = Date.parse(parts[0].trim()), b = Date.parse(parts[1].trim());
    if (isNaN(a) || isNaN(b) || b <= a || b - a > 24 * 3600e3) return;
    iv.push([a, b]);
  });
  if (!iv.length) return null;
  iv.sort(function (x, y) { return x[0] - y[0]; });
  var total = 0, cur = iv[0].slice();
  for (var i = 1; i < iv.length; i++) { if (iv[i][0] <= cur[1]) cur[1] = Math.max(cur[1], iv[i][1]); else { total += cur[1] - cur[0]; cur = iv[i].slice(); } }
  total += cur[1] - cur[0];
  var iso = function (ms) { return new Date(ms).toISOString(); };
  return { minutes: Math.round(total / 60000), bed: iso(iv[0][0]), wake: iso(Math.max.apply(null, iv.map(function (x) { return x[1]; }))) };
}

// ---------------- Food photo estimate (Gemini free tier) ----------------
// The key lives in Script Properties (GEMINI_API_KEY); the app never sees it. GEMINI_MODEL can override the model.
// Free-tier requests may be used by Google to improve its products; the app asks for consent before each photo.
var GEMINI_MODELS_ = ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.1-flash-lite'];
var PHOTO_PROMPT_ = 'You estimate nutrition from a photo of a meal for a personal food diary in the Philippines. ' +
  'List each distinct food or drink you can see. For each, estimate the edible amount as served in grams (ml for drinks counts as grams), ' +
  'and the energy and macronutrients for THAT amount, using typical recipes (Filipino home cooking is common). ' +
  'Do not include plates, packaging or garnish too small to matter. If there is no food, return an empty list. ' +
  'Answer with JSON only, exactly this shape: {"items":[{"name":string,"grams":number,"kcal":number,"protein_g":number,"carbs_g":number,"fat_g":number,"fiber_g":number|null,"confidence":"low"|"medium"|"high"}],"notes":string}';
function photoEstimate_(image, hint) {
  var props = PropertiesService.getScriptProperties(), key = props.getProperty('GEMINI_API_KEY');
  if (!key) return { ok: false, error: 'no_key' };
  image = String(image || '').replace(/^data:image\/[a-z]+;base64,/, '');
  if (!/^[A-Za-z0-9+\/=]+$/.test(image) || image.length < 1000) return { ok: false, error: 'image' };
  if (image.length > 4000000) return { ok: false, error: 'image_too_big' };
  var text = PHOTO_PROMPT_ + (hint ? ' The person adds this note about the meal: ' + String(hint).slice(0, 300) : '');
  var body = JSON.stringify({ contents: [{ parts: [{ text: text }, { inline_data: { mime_type: 'image/jpeg', data: image } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } });
  var models = props.getProperty('GEMINI_MODEL') ? [props.getProperty('GEMINI_MODEL')].concat(GEMINI_MODELS_) : GEMINI_MODELS_, last = '';
  for (var i = 0; i < models.length; i++) {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', { method: 'post', contentType: 'application/json', payload: body, headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code === 200) {
      var res = JSON.parse(r.getContentText()), cand = (res.candidates || [])[0];
      if (!cand || !cand.content) return { ok: false, error: 'blocked', detail: (res.promptFeedback && res.promptFeedback.blockReason) || (cand && cand.finishReason) || '' };
      var raw = (cand.content.parts || []).map(function (p) { return p.text || ''; }).join('');
      var parsed = parsePhotoJson_(raw);
      if (!parsed) return { ok: false, error: 'unreadable', model: models[i] };
      return { ok: true, model: models[i], items: parsed.items, notes: parsed.notes };
    }
    last = 'http_' + code;
    if (code === 400 || code === 401 || code === 403) { if (/API key/i.test(r.getContentText())) return { ok: false, error: 'bad_key' }; }
    if (code !== 404 && code !== 429 && code !== 503 && code !== 500) break;   // only these mean "try the next model"
    if (code === 429) last = 'quota';
  }
  return { ok: false, error: last || 'failed' };
}
function parsePhotoJson_(raw) {
  var t = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  var o; try { o = JSON.parse(t); } catch (e) { var m = t.match(/\{[\s\S]*\}/); if (!m) return null; try { o = JSON.parse(m[0]); } catch (e2) { return null; } }
  var list = Array.isArray(o) ? o : o && Array.isArray(o.items) ? o.items : null; if (!list) return null;
  var n = function (v, max) { if (v === null || v === undefined || v === '') return null; var x = Number(v); return isFinite(x) && x >= 0 && x <= max ? Math.round(x * 10) / 10 : null; };
  var items = list.slice(0, 15).map(function (it) {
    return { name: String(it.name || '').slice(0, 80), grams: n(it.grams, 5000), kcal: n(it.kcal, 10000), p: n(it.protein_g, 1000), c: n(it.carbs_g, 1000), f: n(it.fat_g, 1000), fib: n(it.fiber_g, 500),
      confidence: ['low', 'medium', 'high'].indexOf(String(it.confidence)) >= 0 ? String(it.confidence) : 'low' };
  }).filter(function (it) { return it.name && it.grams && it.kcal !== null; });
  return { items: items, notes: String((o && o.notes) || '').slice(0, 300) };
}

// ---------------- Scale screenshot reading (v0.10.3, same Gemini key) ----------------
// For people sharing one scale: Eufy only sends the main user's weigh-ins to Apple Health / Google Fit, so the others
// send a screenshot of their result in the Eufy app and the numbers are read from it (they check them before saving).
var SCALE_PROMPT_ = 'This is a screenshot of a smart-scale app (for example eufy Life) showing one weigh-in result. ' +
  'Read the values exactly as shown; do not estimate anything that is not on the screen (use null). Convert pounds to kg and stones to kg. ' +
  'Answer with JSON only, exactly this shape: {"date":"YYYY-MM-DD"|null,"time":"HH:MM"|null,"name":string|null,"weight_kg":number|null,"body_fat_pct":number|null,' +
  '"muscle_kg":number|null,"body_water_pct":number|null,"visceral_fat":number|null,"bone_kg":number|null,"lean_kg":number|null,"bmi":number|null,"bmr_kcal":number|null}';
function scaleRead_(image) {
  var props = PropertiesService.getScriptProperties(), key = props.getProperty('GEMINI_API_KEY');
  if (!key) return { ok: false, error: 'no_key' };
  image = String(image || '').replace(/^data:image\/[a-z]+;base64,/, '');
  if (!/^[A-Za-z0-9+\/=]+$/.test(image) || image.length < 1000) return { ok: false, error: 'image' };
  if (image.length > 4000000) return { ok: false, error: 'image_too_big' };
  var body = JSON.stringify({ contents: [{ parts: [{ text: SCALE_PROMPT_ }, { inline_data: { mime_type: 'image/jpeg', data: image } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
  var models = props.getProperty('GEMINI_MODEL') ? [props.getProperty('GEMINI_MODEL')].concat(GEMINI_MODELS_) : GEMINI_MODELS_, last = '';
  for (var i = 0; i < models.length; i++) {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', { method: 'post', contentType: 'application/json', payload: body, headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code === 200) {
      var res = JSON.parse(r.getContentText()), cand = (res.candidates || [])[0];
      if (!cand || !cand.content) return { ok: false, error: 'blocked' };
      var reading = parseScaleJson_((cand.content.parts || []).map(function (p) { return p.text || ''; }).join(''));
      if (!reading) return { ok: false, error: 'unreadable', model: models[i] };
      if (reading.weight_kg === null) return { ok: false, error: 'no_weight', model: models[i] };
      return { ok: true, model: models[i], reading: reading };
    }
    last = 'http_' + code;
    if ((code === 400 || code === 401 || code === 403) && /API key/i.test(r.getContentText())) return { ok: false, error: 'bad_key' };
    if (code !== 404 && code !== 429 && code !== 503 && code !== 500) break;
    if (code === 429) last = 'quota';
  }
  return { ok: false, error: last || 'failed' };
}
function parseScaleJson_(raw) {
  var t = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''), o;
  try { o = JSON.parse(t); } catch (e) { var m = t.match(/\{[\s\S]*\}/); if (!m) return null; try { o = JSON.parse(m[0]); } catch (e2) { return null; } }
  if (!o || typeof o !== 'object') return null;
  var n = function (v, lo, hi) { if (v === null || v === undefined || v === '') return null; var x = Number(String(v).replace(',', '.')); return isFinite(x) && x >= lo && x <= hi ? Math.round(x * 10) / 10 : null; };
  return { date: /^\d{4}-\d{2}-\d{2}$/.test(String(o.date || '')) ? String(o.date) : null, time: /^\d{1,2}:\d{2}$/.test(String(o.time || '')) ? String(o.time) : null, name: o.name ? String(o.name).slice(0, 40) : null,
    weight_kg: n(o.weight_kg, 20, 300), body_fat_pct: n(o.body_fat_pct, 2, 75), muscle_kg: n(o.muscle_kg, 5, 200), body_water_pct: n(o.body_water_pct, 20, 85), visceral_fat: n(o.visceral_fat, 1, 60), bone_kg: n(o.bone_kg, 0.5, 10), lean_kg: n(o.lean_kg, 10, 250), bmi: n(o.bmi, 10, 80), bmr_kcal: n(o.bmr_kcal, 500, 5000) };
}

// ---------------- Reminder notifications (Web Push via the Cloudflare Worker) ----------------
var CATEGORY_NAMES_ = { medication: 'Medication', supplements: 'Supplements', water: 'Water', meals: 'Meals', weight: 'Weight', waist: 'Waist', exercise: 'Exercise', walk: 'Walk', other: 'Reminder' };
function pushSecretOk_(given) {
  var want = PropertiesService.getScriptProperties().getProperty('PUSH_SECRET');
  if (!want || !given || String(given).length !== want.length) return false;
  var d = 0; for (var i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ String(given).charCodeAt(i);
  return d === 0;
}
function pushSheet_() { return ss_().getSheetByName('_push') || ensureSheet_(ss_(), '_push', PRIVATE._push); }
function pushSubscribe_(pid, sub, device) {
  if (!sub || !/^https:\/\//.test(String(sub.endpoint || '')) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return { ok: false, error: 'subscription' };
  var sh = pushSheet_(); deleteWhere_('_push', 'endpoint', sub.endpoint);
  sh.appendRow([String(sub.endpoint), pid, String(sub.keys.p256dh), String(sub.keys.auth), String(device || '').slice(0, 80), now_(), '']);
  return { ok: true };
}
function pushQueueTest_(pid) {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('VAPID_PUBLIC')) return { ok: false, error: 'not_configured' };
  if (!rows_('_push').some(function (r) { return r.profile_id === pid; })) return { ok: false, error: 'no_subscription' };
  var tests = JSON.parse(props.getProperty('PUSH_TESTS') || '[]'); if (tests.indexOf(pid) < 0) tests.push(pid);
  props.setProperty('PUSH_TESTS', JSON.stringify(tests));
  return { ok: true };
}
/** Ask the Worker to send now, and pass its answer back so the app can show what happened. */
function pushKickWorker_() {
  var props = PropertiesService.getScriptProperties(), url = props.getProperty('WORKER_URL');
  if (!url) return { ok: true, queued: true };
  var r;
  try { r = UrlFetchApp.fetch(String(url).replace(/\/+$/, '') + '/run', { method: 'post', headers: { 'x-push-secret': props.getProperty('PUSH_SECRET') || '' }, muteHttpExceptions: true }); }
  catch (e) { return { ok: false, error: 'worker_unreachable', detail: String(e && e.message || e).slice(0, 200) }; }
  var code = r.getResponseCode(), text = r.getContentText(), body = null;
  try { body = JSON.parse(text); } catch (e) { body = null; }
  if (code === 403) return { ok: false, error: 'worker_secret' };
  if (code !== 200 || !body) return { ok: false, error: 'worker_http_' + code, detail: String(text).slice(0, 200) };
  return { ok: !!body.ok, worker: code, result: body, error: body.ok ? undefined : 'worker_' + (body.error || 'failed'), detail: body.detail };
}
/** Reminders whose time fell in (last run, now], at most 15 minutes back, plus any test requests. */
function pushDue_(now) {
  var props = PropertiesService.getScriptProperties(), tz = Session.getScriptTimeZone();
  var last = props.getProperty('PUSH_LAST') ? new Date(props.getProperty('PUSH_LAST')) : new Date(now.getTime() - 5 * 60000);
  if (now.getTime() - last.getTime() > 15 * 60000) last = new Date(now.getTime() - 15 * 60000);
  props.setProperty('PUSH_LAST', now.toISOString());
  var subs = {}; rows_('_push').forEach(function (r) { (subs[r.profile_id] = subs[r.profile_id] || []).push(r); });
  var items = [], add = function (pid, payload) { (subs[pid] || []).forEach(function (sb) { items.push({ endpoint: sb.endpoint, p256dh: sb.p256dh, auth: sb.auth, payload: payload }); }); };
  JSON.parse(props.getProperty('PUSH_TESTS') || '[]').forEach(function (pid) { add(pid, { title: 'Notifications are on', body: 'Your reminders will arrive like this.', tag: 'test', url: './' }); });
  props.deleteProperty('PUSH_TESTS');
  var profs = {}; rows_('profiles').forEach(function (p) { profs[String(p.id)] = p; });
  var rems = rows_('reminders').filter(function (r) { return truthy_(r.enabled) && !truthy_(r.deleted) && subs[r.profile_id] && (!r.by || String(r.by) === String(r.profile_id) || (profs[r.profile_id] && allowsOthers_(profs[r.profile_id]))); });
  var from = function (r) { var b = r.by && String(r.by) !== String(r.profile_id) && profs[r.by]; return b ? String(b.name || 'Someone') + ' reminds you · ' : ''; };
  // v0.11 smart meal reminders: skipped when that meal is already logged that day.
  var dIdx = null, logged = function (pid, day, meal) {
    if (!dIdx) { dIdx = {}; rows_('diary').forEach(function (x) { if (truthy_(x.deleted)) return; var dd = x.date instanceof Date ? Utilities.formatDate(x.date, tz, 'yyyy-MM-dd') : String(x.date); dIdx[x.profile_id + '|' + dd + '|' + x.meal] = 1; }); }
    return !!dIdx[pid + '|' + day + '|' + meal];
  };
  if (rems.length) {
    for (var t = Math.floor(last.getTime() / 60000) + 1; t <= Math.floor(now.getTime() / 60000); t++) {
      var at = new Date(t * 60000), day = Utilities.formatDate(at, tz, 'yyyy-MM-dd'), hm = Utilities.formatDate(at, tz, 'HH:mm'), dow = Number(Utilities.formatDate(at, tz, 'u')) - 1;
      rems.forEach(function (r) {
        var time = r.time instanceof Date ? Utilities.formatDate(r.time, tz, 'HH:mm') : String(r.time || '').slice(0, 5);
        var days = String(r.days || '1111111'); if (days.length < 7) days = ('0000000' + days).slice(-7);
        var start = r.start instanceof Date ? Utilities.formatDate(r.start, tz, 'yyyy-MM-dd') : String(r.start || ''), end = r.end instanceof Date ? Utilities.formatDate(r.end, tz, 'yyyy-MM-dd') : String(r.end || '');
        if (time !== hm || days.charAt(dow) !== '1' || (start && day < start) || (end && day > end)) return;
        if (truthy_(r.smart) && r.meal) { if (logged(r.profile_id, day, r.meal)) return; add(r.profile_id, { title: String(r.title || r.meal), body: from(r) + r.meal + ' isn’t logged yet · ' + hm, tag: 'rem-' + r.id + '-' + day, url: './' }); return; }
        add(r.profile_id, { title: String(r.title || 'Reminder'), body: from(r) + (CATEGORY_NAMES_[r.category] || 'Reminder') + ' · ' + hm, tag: 'rem-' + r.id + '-' + day, url: './' });
      });
    }
  }
  return { ok: true, items: items, at: now.toISOString() };
}
function pushResult_(req) {
  var gone = (req.gone || []).map(String), n = 0;
  gone.forEach(function (e) { n += deleteWhere_('_push', 'endpoint', e); });
  return { ok: true, removed: n };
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
  } else if (source === 'off_product') {
    if (!/^\d{8,14}$/.test(q)) return { ok: false, error: 'query' };
    var r3 = UrlFetchApp.fetch('https://world.openfoodfacts.org/api/v2/product/' + q + '.json?fields=code,product_name,product_name_en,brands,nutriments,serving_quantity,serving_size', { muteHttpExceptions: true, headers: { 'User-Agent': 'PersonalHealthApp/0.7 (Apps Script)' } });
    if (r3.getResponseCode() === 404) out = { ok: true, source: 'off_product', product: null };
    else if (r3.getResponseCode() !== 200) return { ok: false, error: 'off_' + r3.getResponseCode() };
    else { var pj = JSON.parse(r3.getContentText()); out = { ok: true, source: 'off_product', product: pj.status === 1 ? pj.product : null }; }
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
      if (s.length > (c === 'avatar' ? 45000 : c === 'recipe_json' || c === 'dash' || c === 'units' || c === 'favs' || c === 'prefs' ? 50000 : 500)) return { error: 'length:' + c };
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
