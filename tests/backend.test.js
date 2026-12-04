const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createGas } = require('../tools/gas-mock.js');
const now = () => new Date().toISOString();
function fresh() { const g = createGas(); const code = g.ctx.setup(); return { g, code }; }

test('setup creates every table and a setup code', () => {
  const { g, code } = fresh();
  for (const t of ['profiles', 'foods', 'diary', 'weights', 'measures', 'water', 'targets', 'reminders', 'activity_daily', 'sleep_daily', '_auth', '_sessions']) assert.ok(g.sheets[t], t);
  assert.match(code, /^[0-9A-F]{8}$/); assert.equal(g.sheets._auth.hidden, true);
});
test('profiles need the setup code and a 4–8 digit PIN; names are unique', () => {
  const { g, code } = fresh();
  assert.equal(g.call({ action: 'createProfile', setupCode: 'WRONG', name: 'A', pin: '1234' }).error, 'setup_code');
  assert.equal(g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '12' }).error, 'pin_format');
  assert.ok(g.call({ action: 'createProfile', setupCode: code.toLowerCase(), name: 'A', pin: '1234' }).ok);
  assert.equal(g.call({ action: 'createProfile', setupCode: code, name: 'a', pin: '1234' }).error, 'name_taken');
  assert.deepEqual(g.call({ action: 'status' }).profiles.map((p) => p.name), ['A']);
});
test('PIN is stored hashed and wrong PINs lock the profile after 5 tries', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '4321' });
  assert.ok(!JSON.stringify(g.sheets._auth.data).includes('4321'));
  for (let i = 0; i < 4; i++) assert.equal(g.call({ action: 'login', profileId: a.profileId, pin: '0000' }).error, 'login');
  assert.equal(g.call({ action: 'login', profileId: a.profileId, pin: '0000' }).error, 'locked');
  assert.equal(g.call({ action: 'login', profileId: a.profileId, pin: '4321' }).error, 'locked');
});
test('requests without a valid token are refused', () => {
  const { g } = fresh();
  assert.equal(g.call({ action: 'pull', token: 'nope' }).error, 'auth');
  assert.equal(g.call({ action: 'push', changes: {} }).error, 'auth');
});
test('users only ever see and change their own rows', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  const row = { id: 'w-aaaa-0001', date: '2026-12-01', kg: 78.5, updated_at: now() };
  assert.equal(g.call({ action: 'push', token: a.token, changes: { weights: [row] } }).accepted.length, 1);
  assert.equal(g.call({ action: 'pull', token: b.token }).rows.weights.length, 0);
  const hijack = g.call({ action: 'push', token: b.token, changes: { weights: [{ ...row, kg: 50, updated_at: now() }] } });
  assert.equal(hijack.rejected[0].reason, 'forbidden');
  const spoof = g.call({ action: 'push', token: b.token, changes: { weights: [{ id: 'w-bbbb-0001', profile_id: a.profileId, date: '2026-12-01', kg: 60, updated_at: now() }] } });
  assert.equal(spoof.accepted.length, 1);
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.weights.length, 1);
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.weights[0].kg, 78.5);
  assert.equal(g.call({ action: 'push', token: b.token, changes: { profiles: [{ id: a.profileId, units: 'x', updated_at: now() }] } }).rejected[0].reason, 'forbidden');
});
test('retries never duplicate rows and older edits never overwrite newer ones', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const r = { id: 'water-0000-0001', date: '2026-12-01', time: '07:10', ml: 350, updated_at: '2026-12-01T00:00:02.000Z' };
  g.call({ action: 'push', token: a.token, changes: { water: [r] } }); g.call({ action: 'push', token: a.token, changes: { water: [r] } });
  assert.equal(g.sheets.water.data.length, 2);
  const old = g.call({ action: 'push', token: a.token, changes: { water: [{ ...r, ml: 100, updated_at: '2026-12-01T00:00:01.000Z' }] } });
  assert.equal(old.rejected[0].reason, 'stale');
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.water[0].ml, 350);
});
test('validation rejects bad numbers, dates, enums and ids', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const t = now();
  const res = g.call({ action: 'push', token: a.token, changes: { weights: [{ id: 'w-0000-0001', date: '2026-13-x', kg: 80, updated_at: t }, { id: 'w-0000-0002', date: '2026-12-01', kg: 5, updated_at: t }, { id: 'bad id!', date: '2026-12-01', kg: 80, updated_at: t }], diary: [{ id: 'd-0000-0001', date: '2026-12-01', meal: 'Brunch', updated_at: t }], nope: [] } });
  assert.deepEqual(res.rejected.map((x) => x.reason).sort(), ['date:date', 'enum:meal', 'id', 'range:kg', 'unknown_table'].sort());
  assert.equal(res.accepted.length, 0);
});
test('pull since only returns rows changed after the given server time', async () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const p1 = g.call({ action: 'push', token: a.token, changes: { weights: [{ id: 'w-0000-0001', date: '2026-11-30', kg: 79, updated_at: now() }] } });
  await new Promise((r) => setTimeout(r, 5));
  g.call({ action: 'push', token: a.token, changes: { weights: [{ id: 'w-0000-0002', date: '2026-12-01', kg: 78.5, updated_at: now() }] } });
  const delta = g.call({ action: 'pull', token: a.token, since: p1.serverTime });
  assert.deepEqual(delta.rows.weights.map((r) => r.id), ['w-0000-0002']);
});
test('deleting my data removes only my rows and needs my PIN', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  g.call({ action: 'push', token: b.token, changes: { weights: [{ id: 'w-bbbb-0001', date: '2026-12-01', kg: 60, updated_at: now() }] } });
  assert.equal(g.call({ action: 'deleteMyData', token: a.token, pin: '9999' }).error, 'login');
  assert.ok(g.call({ action: 'deleteMyData', token: a.token, pin: '1111' }).ok);
  assert.equal(g.call({ action: 'pull', token: a.token }).error, 'auth');
  assert.equal(g.call({ action: 'pull', token: b.token }).rows.weights.length, 1);
  assert.deepEqual(g.call({ action: 'status' }).profiles.map((p) => p.name), ['B']);
});
test('changing PIN works and the old PIN stops working', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  assert.ok(g.call({ action: 'changePin', token: a.token, oldPin: '1111', newPin: '5678' }).ok);
  assert.equal(g.call({ action: 'login', profileId: a.profileId, pin: '1111' }).error, 'login');
  assert.ok(g.call({ action: 'login', profileId: a.profileId, pin: '5678' }).ok);
});
test('profile pictures: styles and small photos are accepted, anything else is refused', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const prof = (avatar) => ({ id: a.profileId, name: 'A', avatar, updated_at: now() });
  const push = (avatar) => g.call({ action: 'push', token: a.token, changes: { profiles: [prof(avatar)] } });
  assert.equal(push('style:berry:heart').accepted.length, 1);
  assert.equal(push('photo:data:image/jpeg;base64,' + 'A'.repeat(30000)).accepted.length, 1);
  assert.equal(push('photo:data:image/jpeg;base64,' + 'A'.repeat(46000)).rejected[0].reason, 'length:avatar');
  assert.equal(push('https://example.com/x.png').rejected[0].reason, 'avatar');
  assert.equal(push('photo:data:text/html;base64,PGgxPg==').rejected[0].reason, 'avatar');
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.profiles[0].avatar.slice(0, 22), 'photo:data:image/jpeg;');
});
test('foods keep saturated fat from a pack label', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const food = { id: 'f-aaaa-0001', name: 'Crackers', kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: 468.8, satfat: 9.4, origin: 'label', updated_at: now() };
  assert.equal(g.call({ action: 'push', token: a.token, changes: { foods: [food] } }).accepted.length, 1);
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.foods[0].satfat, 9.4);
  assert.equal(g.call({ action: 'push', token: a.token, changes: { foods: [{ ...food, satfat: -1, updated_at: now() }] } }).rejected[0].reason, 'range:satfat');
});
test('re-running setup after new columns were added keeps every value in the right column', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const food = { id: 'f-aaaa-0002', name: 'Rice', kind: 'ingredient', ref_qty: 100, ref_unit: 'g', kcal: 130, sugar: 0.1, sodium: 1, origin: 'manual', updated_at: now() };
  g.call({ action: 'push', token: a.token, changes: { foods: [food] } });
  // Simulate a Sheet made by the previous version: no satfat column.
  const sh = g.sheets.foods, k = sh.data[0].indexOf('satfat');
  sh.data = sh.data.map((r) => r.slice(0, k).concat(r.slice(k + 1)));
  assert.equal(sh.data[0].indexOf('satfat'), -1);
  g.ctx.setup();
  const back = g.call({ action: 'pull', token: a.token }).rows.foods[0];
  assert.equal(back.name, 'Rice'); assert.equal(back.sodium, 1); assert.equal(back.sugar, 0.1); assert.equal(back.satfat, null); assert.equal(back.origin, 'manual');
});
test('the food library is shared; diaries, weights and favourites stay private', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  const food = { id: 'f-shar-0001', name: 'Adobo', kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: 190, origin: 'manual', updated_at: now() };
  g.call({ action: 'push', token: a.token, changes: { foods: [food], diary: [{ id: 'd-aaaa-0001', date: '2026-12-01', meal: 'Lunch', food_id: food.id, name: 'Adobo', qty: 100, unit: 'g', grams: 100, kcal: 190, updated_at: now() }], profiles: [{ id: a.profileId, name: 'A', favs: '["f-shar-0001"]', updated_at: now() }] } });
  const pb = g.call({ action: 'pull', token: b.token }).rows;
  assert.equal(pb.foods.length, 1); assert.equal(pb.foods[0].name, 'Adobo');
  assert.equal(pb.diary.length, 0); assert.equal(pb.profiles.filter((p) => p.id === a.profileId).length, 0);
  // B corrects the shared food: accepted, and it still belongs to A (who added it)
  const edit = g.call({ action: 'push', token: b.token, changes: { foods: [{ ...food, kcal: 185, updated_at: now() }] } });
  assert.equal(edit.accepted.length, 1);
  const fa = g.call({ action: 'pull', token: a.token }).rows.foods[0];
  assert.equal(fa.kcal, 185); assert.equal(g.sheets.foods.data[1][1], a.profileId);
  // B deleting all their data keeps the shared library
  g.call({ action: 'deleteMyData', token: b.token, pin: '2222' });
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.foods.length, 1);
});
test('online food search: USDA goes through the script with a hidden key; results are cached', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  assert.equal(g.call({ action: 'foodSearch', token: a.token, q: 'rice', source: 'usda' }).error, 'no_key');
  assert.equal(g.call({ action: 'foodSearch', q: 'rice', source: 'usda' }).error, 'auth');
  g.props.FDC_API_KEY = 'SECRET';
  g.setFetch((url) => ({ code: 200, body: JSON.stringify({ foods: [
    { fdcId: 168878, description: 'Rice, white, long-grain, regular, enriched, cooked', dataType: 'SR Legacy', foodNutrients: [{ nutrientId: 1008, value: 130 }, { nutrientId: 1003, value: 2.69 }, { nutrientId: 1005, value: 28.2 }, { nutrientId: 1004, value: 0.28 }, { nutrientId: 1079, value: 0.4 }, { nutrientId: 1093, value: 1 }] },
    { fdcId: 2512381, description: 'Chicken breast, cooked', dataType: 'Foundation', foodNutrients: [{ nutrientId: 2047, value: 151 }, { nutrientId: 1003, value: 31 }] },
  ] }) }));
  const r = g.call({ action: 'foodSearch', token: a.token, q: 'rice', source: 'usda' });
  assert.equal(r.ok, true); assert.equal(r.items.length, 2);
  assert.deepEqual([r.items[0].id, r.items[0].kcal, r.items[0].p, r.items[0].sugar], ['fdc:168878', 130, 2.69, null]);
  assert.equal(r.items[1].kcal, 151);                         // Foundation foods report energy as Atwater (2047)
  assert.ok(g.fetches[0].includes('api_key=SECRET') && !JSON.stringify(r).includes('SECRET'));
  g.call({ action: 'foodSearch', token: a.token, q: 'Rice', source: 'usda' });
  assert.equal(g.fetches.length, 1);                          // second search served from cache
});
test('iPhone Shortcut code: adds steps and sleep, replaces the day on re-run, and can do nothing else', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  assert.equal(sc.ok, true);
  let r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-01', steps: '7842.0', active_kcal: '412.6', asleep_min: '431', sleep_date: '2026-12-01' });
  assert.equal(r.ok, true); assert.equal(r.saved, 2);
  r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-01', steps: '9,010' });
  const rows = g.call({ action: 'pull', token: a.token }).rows;
  assert.equal(rows.activity_daily.length, 1); assert.equal(rows.activity_daily[0].steps, 9010); assert.equal(rows.activity_daily[0].source, 'shortcut');
  assert.equal(rows.sleep_daily[0].asleep_min, 431);
  assert.equal(g.call({ action: 'ingest', token: sc.token, steps: 'lots' }).error, 'number:steps');
  assert.equal(g.call({ action: 'ingest', token: sc.token, steps: '-5' }).error, 'range:steps');
  assert.equal(g.call({ action: 'ingest', token: sc.token }).error, 'nothing_to_save');
  // the Shortcut code can't read, push or make more codes
  for (const action of ['pull', 'push', 'shortcutToken', 'deleteMyData', 'changePin', 'foodSearch']) assert.equal(g.call({ action, token: sc.token, changes: {} }).error, 'auth', action);
  // a normal session can't ingest through the shortcut path by accident (it's not an action for apps)
  assert.equal(g.call({ action: 'ingest', token: a.token }).ok, false);
});

test('Shortcut numbers: units, thousands separators, lists and line breaks are understood', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const send = (steps, kcal) => g.call({ action: 'ingest', token: sc.token, date: '2026-12-01', steps, active_kcal: kcal });
  const get = () => g.call({ action: 'pull', token: a.token }).rows.activity_daily[0];
  for (const [inS, inK, outS, outK] of [['7842 steps', '412.6 kcal', 7842, 413], ['7,842 count', '412.6\u00a0kcal', 7842, 413], ['7 842', '412', 7842, 412], [['7842'], ['400', '12.6'], 7842, 413], ['7842\n', '', 7842, null], [7842, 412.6, 7842, 413]]) {
    const r = send(inS, inK); assert.equal(r.ok, true, JSON.stringify([inS, r]));
    assert.equal(get().steps, outS); assert.equal(get().active_kcal, outK);
  }
  const bad = send('lots', '');
  assert.equal(bad.error, 'number:steps'); assert.equal(bad.received, 'lots');
});

test('photo estimate: key stays in the script, JSON is checked, quota falls back to the next model', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const img = 'A'.repeat(4000);
  assert.equal(g.call({ action: 'photoEstimate', token: a.token, image: img }).error, 'no_key');
  g.props.GEMINI_API_KEY = 'GKEY';
  const seen = [];
  g.setFetch((url, opt) => {
    seen.push([url, opt.headers['x-goog-api-key'], JSON.parse(opt.payload).contents[0].parts[1].inline_data.mime_type]);
    if (url.includes('gemini-3.5-flash')) return { code: 429, body: '{"error":{"status":"RESOURCE_EXHAUSTED"}}' };
    return { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: '```json\n{"items":[{"name":"Chicken adobo","grams":180,"kcal":390,"protein_g":32,"carbs_g":6,"fat_g":26,"fiber_g":null,"confidence":"medium"},{"name":"Steamed rice","grams":160,"kcal":208,"protein_g":4.3,"carbs_g":45,"fat_g":0.4,"fiber_g":0.6,"confidence":"high"},{"name":"Fork","grams":0,"kcal":0}],"notes":"Sauce amount guessed"}\n```' }] } }] }) };
  });
  const r = g.call({ action: 'photoEstimate', token: a.token, image: 'data:image/jpeg;base64,' + img, hint: '1 cup rice' });
  assert.equal(r.ok, true); assert.equal(r.model, 'gemini-2.5-flash');
  assert.deepEqual(r.items.map((i) => [i.name, i.grams, i.kcal, i.p, i.fib, i.confidence]), [['Chicken adobo', 180, 390, 32, null, 'medium'], ['Steamed rice', 160, 208, 4.3, 0.6, 'high']]);
  assert.equal(seen[0][1], 'GKEY'); assert.ok(!JSON.stringify(r).includes('GKEY')); assert.equal(seen[1][2], 'image/jpeg');
  g.setFetch(() => ({ code: 429, body: '{}' }));
  assert.equal(g.call({ action: 'photoEstimate', token: a.token, image: img }).error, 'quota');
  g.setFetch(() => ({ code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'I think this is pasta.' }] } }] }) }));
  assert.equal(g.call({ action: 'photoEstimate', token: a.token, image: img }).error, 'unreadable');
  assert.equal(g.call({ action: 'photoEstimate', image: img }).error, 'auth');
});

test('barcode lookup through the script: found, not found', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  g.setFetch((url) => (url.includes('/4800016644504.json') ? { code: 200, body: JSON.stringify({ status: 1, product: { code: '4800016644504', product_name: 'SkyFlakes', nutriments: { 'energy-kcal_100g': 452 } } }) } : { code: 404, body: '{"status":0}' }));
  assert.equal(g.call({ action: 'foodSearch', token: a.token, q: '4800016644504', source: 'off_product' }).product.product_name, 'SkyFlakes');
  assert.equal(g.call({ action: 'foodSearch', token: a.token, q: '4800000000000', source: 'off_product' }).product, null);
  assert.equal(g.call({ action: 'foodSearch', token: a.token, q: 'abc', source: 'off_product' }).error, 'query');
});

test('reminder notifications: due in Manila time, right weekdays and dates, tests, gone subscriptions removed', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  assert.equal(g.call({ action: 'pushTest', token: a.token }).error, 'not_configured');
  g.props.VAPID_PUBLIC = 'BPUB'; g.props.PUSH_SECRET = 's3cret-s3cret-s3cret';
  assert.equal(g.call({ action: 'pushConfig', token: a.token }).publicKey, 'BPUB');
  const sub = (n) => ({ endpoint: 'https://web.push.apple.com/' + n, keys: { p256dh: 'P' + n, auth: 'A' + n } });
  assert.equal(g.call({ action: 'pushSubscribe', token: a.token, sub: sub(1), device: 'iPhone' }).ok, true);
  g.call({ action: 'pushSubscribe', token: a.token, sub: sub(1), device: 'iPhone' });          // same phone again: still one row
  g.call({ action: 'pushSubscribe', token: b.token, sub: sub(2) });
  assert.equal(g.sheets._push.data.length, 3);
  const t = () => new Date().toISOString();
  g.call({ action: 'push', token: a.token, changes: { reminders: [
    { id: 'r-weekday-0800', title: 'Vitamin D', category: 'supplements', time: '08:00', days: '1111100', start: '2026-11-01', end: '', enabled: true, updated_at: t() },
    { id: 'r-off-0800', title: 'Switched off', category: 'other', time: '08:00', days: '1111111', start: '2026-11-01', end: '', enabled: false, updated_at: t() },
    { id: 'r-ended-0800', title: 'Ended', category: 'other', time: '08:00', days: '1111111', start: '2026-11-01', end: '2026-11-30', enabled: true, updated_at: t() },
    { id: 'r-midnight', title: 'Late pill', category: 'medication', time: '00:00', days: '0001000', start: '', end: '', enabled: true, updated_at: t() }] } });
  assert.equal(g.call({ action: 'pushDue', secret: 'wrong' }).error, 'forbidden');
  const due = (iso, last) => { if (last) g.props.PUSH_LAST = last; return JSON.parse(JSON.stringify(g.ctx.pushDue_(new Date(iso)))); };
  // Wed 2 Dec 2026, 08:00 Manila = 00:00 UTC
  let r = due('2026-12-02T00:00:30Z', '2026-12-01T23:55:00Z');
  assert.deepEqual(r.items.map((i) => [i.endpoint, i.payload.title, i.payload.body]), [['https://web.push.apple.com/1', 'Vitamin D', 'Supplements · 08:00']]);
  assert.equal(due('2026-12-02T00:05:00Z').items.length, 0);                                // already sent: not repeated
  assert.equal(due('2026-12-06T00:00:10Z', '2026-12-05T23:58:00Z').items.length, 0);         // Sunday: weekdays only
  // Thursday 00:00 Manila (Wed 16:00 UTC), across midnight
  assert.deepEqual(due('2026-12-02T16:01:00Z', '2026-12-02T15:57:00Z').items.map((i) => i.payload.title), ['Late pill']);
  // long gap: only the last 15 minutes are caught up, no flood
  assert.equal(due('2026-12-09T03:00:00Z', '2026-12-01T00:00:00Z').items.length, 0);
  // test notification for profile B only
  g.props.WORKER_URL = '';
  assert.equal(g.call({ action: 'pushTest', token: b.token }).queued, true);
  r = g.call({ action: 'pushDue', secret: 's3cret-s3cret-s3cret' });
  assert.deepEqual(r.items.map((i) => [i.endpoint, i.payload.tag]), [['https://web.push.apple.com/2', 'test']]);
  assert.equal(g.call({ action: 'pushDue', secret: 's3cret-s3cret-s3cret' }).items.length, 0);
  // the Worker reports a dead subscription
  assert.equal(g.call({ action: 'pushResult', secret: 's3cret-s3cret-s3cret', gone: ['https://web.push.apple.com/2'] }).removed, 1);
  assert.equal(g.sheets._push.data.length, 2);
  assert.equal(g.call({ action: 'pushUnsubscribe', token: a.token, endpoint: 'https://web.push.apple.com/1' }).removed, 1);
});

test('Send a test: the Worker can call back into the script (no lock held), and its answer reaches the app', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  Object.assign(g.props, { VAPID_PUBLIC: 'BPUB', PUSH_SECRET: 'sec-sec-sec-sec', WORKER_URL: 'https://health-reminders.me.workers.dev/' });
  assert.equal(g.call({ action: 'pushTest', token: a.token }).error, 'no_subscription');
  g.call({ action: 'pushSubscribe', token: a.token, sub: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'P', auth: 'A' } } });
  let seen = null;
  // stand-in Worker: on /run it immediately asks the script what's due, like worker.js does
  g.setFetch((url, opt) => {
    assert.equal(url, 'https://health-reminders.me.workers.dev/run'); assert.equal(opt.headers['x-push-secret'], 'sec-sec-sec-sec');
    const due = g.call({ action: 'pushDue', secret: 'sec-sec-sec-sec' });
    seen = due;
    return { code: 200, body: JSON.stringify({ ok: true, due: due.items.length, sent: due.items.length, gone: 0, failed: [] }) };
  });
  const r = g.call({ action: 'pushTest', token: a.token });
  assert.equal(seen.ok, true, 'the callback must not hit the lock: ' + JSON.stringify(seen));
  assert.equal(seen.items[0].payload.tag, 'test');
  assert.equal(r.ok, true); assert.equal(r.result.sent, 1);
  // Worker reports Apple's refusal → passed through
  g.setFetch(() => ({ code: 200, body: JSON.stringify({ ok: true, due: 1, sent: 0, gone: 0, failed: [{ to: 'web.push.apple.com', status: 403, reply: '{"reason":"BadJwtToken"}' }] }) }));
  assert.equal(g.call({ action: 'pushTest', token: a.token }).result.failed[0].reply, '{"reason":"BadJwtToken"}');
  // wrong secret on the Worker side
  g.setFetch(() => ({ code: 403, body: 'forbidden' }));
  assert.equal(g.call({ action: 'pushTest', token: a.token }).error, 'worker_secret');
});

test('Shortcut sleep: overlapping Watch + iPhone records count once; stages win over a doubled total; absurd totals are refused', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  // Watch: 23:10–06:11 (7h01). iPhone: 23:30–05:50 inside it. Stage blocks inside it again. Summed naively ≈ 15h+.
  const spans = ['2026-12-01T23:10:00+08:00/2026-12-02T06:11:00+08:00', '2026-12-01T23:30:00+08:00/2026-12-02T05:50:00+08:00', '2026-12-02T01:00:00+08:00/2026-12-02T02:00:00+08:00'].join('\n');
  let r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', sleep_date: '2026-12-02', asleep_min: '742', sleep_spans: spans });
  assert.equal(r.ok, true);
  let s = g.call({ action: 'pull', token: a.token }).rows.sleep_daily[0];
  assert.equal(s.asleep_min, 421);                                  // 7h01
  assert.ok(String(s.bed_at).startsWith('2026-12-01T15:10'));       // stored in UTC
  // stages: deep + REM + core replaces a doubled total
  r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', sleep_date: '2026-12-02', asleep_min: '742', deep_min: '58', rem_min: '96', core_min: '267' });
  s = g.call({ action: 'pull', token: a.token }).rows.sleep_daily[0];
  assert.equal(s.asleep_min, 421); assert.equal(s.deep_min, 58); assert.equal(s.light_min, 267);
  // more than 20 hours is refused with a clear message
  r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', asleep_min: '1500' });
  assert.equal(r.ok, false); assert.equal(r.error, 'sleep_too_long');
});

test('Shortcut raw records: iPhone + Watch steps counted once, sleep merged per night, past days repaired, time zone independent', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const W = "J's Apple Watch", P = "J's iPhone";
  const steps = [
    `2026-11-30T21:00:00+08:00|2026-11-30T21:05:00+08:00|200|${W}`,   // oldest, partly covered day: skipped
    // yesterday: watch 3,000; iPhone recorded the same walk (1,400, fully overlapping) + 500 while the watch was off
    `2026-12-01T08:00:00+08:00|2026-12-01T08:30:00+08:00|3000|${W}`,
    `2026-12-01T08:05:00+08:00|2026-12-01T08:25:00+08:00|1400|${P}`,
    `2026-12-01T20:00:00+08:00|2026-12-01T20:10:00+08:00|500|${P}`,
    // today: watch 2,619 in two records; iPhone 1,437 half covered (10 of 20 min)
    `2026-12-02T07:00:00+08:00|2026-12-02T07:20:00+08:00|1619|${W}`,
    `2026-12-02T12:00:00+08:00|2026-12-02T12:10:00+08:00|1000|${W}`,
    `2026-12-02T12:00:00+08:00|2026-12-02T12:20:00+08:00|1437|${P}`,
  ].join('\n');
  const sleep = [
    // last night: Watch stages 23:10–06:11 (7 h 01 m) incl. 10 min awake; iPhone "Asleep" 23:00–06:30; In Bed 22:50–06:40
    `2026-12-01T22:50:00+08:00|2026-12-02T06:40:00+08:00|In Bed|${P}`,
    `2026-12-01T23:00:00+08:00|2026-12-02T06:30:00+08:00|Asleep|${P}`,
    `2026-12-01T23:10:00+08:00|2026-12-02T01:00:00+08:00|Core|${W}`,
    `2026-12-02T01:00:00+08:00|2026-12-02T02:00:00+08:00|Deep|${W}`,
    `2026-12-02T02:00:00+08:00|2026-12-02T02:10:00+08:00|Awake|${W}`,
    `2026-12-02T02:10:00+08:00|2026-12-02T03:40:00+08:00|REM|${W}`,
    `2026-12-02T03:40:00+08:00|2026-12-02T06:21:00+08:00|Core|${W}`,
  ].join('\n');
  // An earlier wrong row for yesterday (as if the old Shortcut had sent today's steps under yesterday's date)
  g.call({ action: 'ingest', token: sc.token, date: '2026-12-01', steps: '4056', active_kcal: '410' });
  const r = g.call({ action: 'ingest', token: sc.token, steps_samples: steps, sleep_samples: sleep });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.date, '2026-12-02');
  assert.match(r.summary, /2026-12-02: 2619 steps saved \(Watch first\) · Watch 2619 \+ other 0 · split method 3338 · iPhone first 3056/);
  assert.match(r.summary, /slept 7 h 01 m from Apple Watch/);
  const rows = g.call({ action: 'pull', token: a.token }).rows;
  const act = Object.fromEntries(rows.activity_daily.map((x) => [x.date, x]));
  assert.equal(act['2026-12-01'].steps, 3500);        // repaired: 3,000 + the 500 the watch missed
  assert.equal(act['2026-12-01'].active_kcal, 410);   // other values for that day kept
  const sl = rows.sleep_daily.find((x) => x.date === '2026-12-02');
  assert.equal(sl.asleep_min, 421); assert.equal(sl.deep_min, 60); assert.equal(sl.rem_min, 90); assert.equal(sl.light_min, 271); assert.equal(sl.awake_min, 10);
  // bad line → clear error
  const bad = g.call({ action: 'ingest', token: sc.token, steps_samples: 'Dec 2, 2026 at 7:00 AM|Dec 2|100|x' });
  assert.equal(bad.ok, false); assert.equal(bad.error, 'steps_samples_format');
});

test('Shortcut raw records: partly covered oldest day is not overwritten; sleep diagnostics reported', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  g.call({ action: 'ingest', token: sc.token, date: '2026-11-30', steps: '9000' });
  const W = 'Apple Watch';
  const steps = [`2026-11-30T21:00:00+08:00|2026-11-30T21:10:00+08:00|500|${W}`, `2026-12-01T09:00:00+08:00|2026-12-01T09:10:00+08:00|1800|${W}`, `2026-12-02T09:00:00+08:00|2026-12-02T09:10:00+08:00|2600|${W}`].join('\n');
  const r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: steps, sleep_samples: '' });
  assert.equal(r.ok, true);
  assert.ok(!/2026-11-30/.test(r.summary)); assert.match(r.summary, /SleepLines was empty/);
  const act = Object.fromEntries(g.call({ action: 'pull', token: a.token }).rows.activity_daily.map((x) => [x.date, x.steps]));
  assert.equal(act['2026-11-30'], 9000); assert.equal(act['2026-12-01'], 1800); assert.equal(act['2026-12-02'], 2600);
});

test('Shortcut steps: one record per day is kept as-is', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const lines = ['2026-11-30T00:00:00+08:00|2026-12-01T00:00:00+08:00|5611|', '2026-12-01T00:00:00+08:00|2026-12-02T00:00:00+08:00|1885|', '2026-12-02T00:00:00+08:00|2026-12-03T00:00:00+08:00|2670|'].join('\n');
  const r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: lines });
  assert.equal(r.ok, true); assert.match(r.summary, /2026-12-02: 2670 steps saved/); assert.match(r.summary, /2026-12-01: 1885 steps saved/);
  const act = Object.fromEntries(g.call({ action: 'pull', token: a.token }).rows.activity_daily.map((x) => [x.date, x.steps]));
  assert.equal(act['2026-12-01'], 1885); assert.equal(act['2026-12-02'], 2670);
});

test('Shortcut steps: iPhone-first ranking, and a record crossing midnight is split between the two days', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const lines = [
    '2026-11-30T10:00:00+08:00|2026-11-30T10:10:00+08:00|10|Apple Watch',              // oldest day, skipped
    '2026-12-01T23:50:00+08:00|2026-12-02T00:10:00+08:00|200|Apple Watch',             // 100 to Dec 1, 100 to Dec 2
    '2026-12-02T09:00:00+08:00|2026-12-02T09:10:00+08:00|1000|Apple Watch',
    '2026-12-02T09:00:00+08:00|2026-12-02T09:10:00+08:00|900|iPhone',                  // same walk, iPhone counted 900
  ].join('\n');
  let r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: lines });
  assert.match(r.summary, /2026-12-01: 100 steps saved \(Watch first\)/); assert.match(r.summary, /2026-12-02: 1100 steps saved \(Watch first\) · Watch 1100 \+ other 0 · split method 1100 · iPhone first 1000/);
  r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: lines, steps_priority: 'iPhone' });
  assert.match(r.summary, /2026-12-02: 1000 steps saved \(iPhone first\)/);
  const act = Object.fromEntries(g.call({ action: 'pull', token: a.token }).rows.activity_daily.map((x) => [x.date, x.steps]));
  assert.equal(act['2026-12-02'], 1000); assert.equal(act['2026-12-01'], 100);
});

test('Shortcut steps: an iPhone and a third-party app recording the same walk count once', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const lines = [
    '2026-12-01T06:00:00+08:00|2026-12-01T06:10:00+08:00|5|Jinky\'s iPhone',
    '2026-12-02T07:00:00+08:00|2026-12-02T07:10:00+08:00|1000|Jinky\'s Apple Watch',
    '2026-12-02T18:00:00+08:00|2026-12-02T18:20:00+08:00|600|Jinky\'s iPhone',     // Watch off; phone + band app both counted this walk
    '2026-12-02T18:00:00+08:00|2026-12-02T18:20:00+08:00|640|Hebeanx',
  ].join('\n');
  const r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: lines });
  assert.match(r.summary, /2026-12-02: 1600 steps saved \(Watch first\)/);
  assert.match(r.summary, /raw by source: .*Hebeanx 640/);
});

test('Shortcut scale readings: one row per weigh-in, deleted ones never come back, hand-typed duplicates skipped', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token });
  const pid = g.call({ action: 'pull', token: a.token }).profile ? undefined : undefined;
  // a weight typed by hand on 1 Dec
  const now = new Date().toISOString();
  g.call({ action: 'push', token: a.token, changes: { weights: [{ id: 'manual-weight-01', date: '2026-12-01', kg: 84.6, note: '', updated_at: now }] } });
  const S = 'eufy Life';
  const w = [`2026-12-01T07:00:12+08:00|2026-12-01T07:00:12+08:00|84.65|${S}`, `2026-12-02T07:05:00+08:00|2026-12-02T07:05:00+08:00|84.3|${S}`, `2026-12-02T19:30:00+08:00|2026-12-02T19:30:00+08:00|85.1|${S}`].join('\n');
  const f = [`2026-12-02T07:05:00+08:00|2026-12-02T07:05:00+08:00|0.268|${S}`, `2026-12-02T19:30:00+08:00|2026-12-02T19:30:00+08:00|27.1|${S}`].join('\n');
  const l = `2026-12-02T07:05:00+08:00|2026-12-02T07:05:00+08:00|61.7|${S}`;
  let r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', weight_samples: w, fat_samples: f, lean_samples: l });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(r.summary, /Scale: 3 weigh-ins received, 5 new or changed, 1 already typed in by hand/);
  let rows = g.call({ action: 'pull', token: a.token }).rows;
  const scaleW = rows.weights.filter((x) => String(x.id).startsWith('w-hk-'));
  assert.deepEqual(scaleW.map((x) => [x.date, x.kg]).sort(), [['2026-12-02', 84.3], ['2026-12-02', 85.1]]);
  assert.ok(scaleW.every((x) => /^w-hk-.+-20261202(070500|193000)$/.test(x.id)));
  assert.equal(rows.measures.find((x) => x.id.endsWith('-bf-20261202070500')).value, 26.8);
  assert.equal(rows.measures.find((x) => x.site === 'lean').value, 61.7);
  // the user deletes the evening reading in the app; the next Shortcut run must not bring it back
  const ev = scaleW.find((x) => x.id.endsWith('193000'));
  g.call({ action: 'push', token: a.token, changes: { weights: [{ ...ev, deleted: true, updated_at: new Date(Date.now() + 1000).toISOString() }] } });
  r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', weight_samples: w });
  assert.match(r.summary, /1 you deleted left out/);
  rows = g.call({ action: 'pull', token: a.token }).rows;
  assert.equal(rows.weights.find((x) => x.id === ev.id).deleted, true);
  // bad line → clear error
  assert.equal(g.call({ action: 'ingest', token: sc.token, weight_samples: 'Dec 2|x|84' }).error, 'weight_samples_format');
});

test('v0.10: stress_daily and meal_plan sync, diary keeps plan_id, values are checked', () => {
  const { g, code } = fresh();
  for (const t of ['stress_daily', 'meal_plan']) assert.ok(g.sheets[t], t);
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1234' }), t = now();
  const plan = { id: 'pl-aaaa-0001', date: '2026-12-03', meal: 'Dinner', food_id: 'f-x', name: 'Sinigang', qty: 1, unit: 'bowl', grams: 400, kcal: 380, p: 28, c: 12, f: 24, fib: 3, status: 'planned', updated_at: t };
  const stress = { id: 'str-aaaa-2026-12-03', date: '2026-12-03', source: 'apple', score: 48, day_score: 61, night_score: 10, rest_min: 30, low_min: 225, med_min: 45, high_min: 165, active_min: 105, blocks: 'z'.repeat(24) + '0123a-'.repeat(12), rhr: 58, sleep_hr: 55, base_rhr: 59, base_sleep_hr: 54, baseline_days: 30, updated_at: t };
  const diary = { id: 'd-aaaa-0001', date: '2026-12-03', meal: 'Dinner', name: 'Sinigang', kcal: 380, plan_id: plan.id, origin: 'plan', updated_at: t };
  const r = g.call({ action: 'push', token: a.token, changes: { meal_plan: [plan], stress_daily: [stress], diary: [diary] } });
  assert.equal(r.accepted.length, 3, JSON.stringify(r.rejected));
  const back = g.call({ action: 'pull', token: a.token }).rows;
  assert.equal(back.diary[0].plan_id, plan.id); assert.equal(back.meal_plan[0].status, 'planned'); assert.equal(back.stress_daily[0].score, 48); assert.equal(back.stress_daily[0].blocks.length, 96);
  const bad = g.call({ action: 'push', token: a.token, changes: { meal_plan: [{ ...plan, id: 'pl-aaaa-0002', status: 'maybe', updated_at: now() }], stress_daily: [{ ...stress, id: 'str-aaaa-2026-12-04', score: 140, updated_at: now() }] } });
  assert.deepEqual(bad.rejected.map((x) => x.reason).sort(), ['enum:status', 'range:score']);
});

test('v0.10.2: an afternoon nap does not stretch the night’s bed/wake times (Sleep Score regularity)', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  const sc = g.call({ action: 'shortcutToken', token: a.token }), W = 'Ann’s Apple Watch';
  const sleep = [`2026-12-01T23:10:00+08:00|2026-12-02T06:10:00+08:00|Core|${W}`, `2026-12-02T14:00:00+08:00|2026-12-02T15:00:00+08:00|Core|${W}`].join('\n');
  const r = g.call({ action: 'ingest', token: sc.token, date: '2026-12-02', steps_samples: '', sleep_samples: sleep });
  assert.equal(r.ok, true, JSON.stringify(r));
  const s = g.call({ action: 'pull', token: a.token }).rows.sleep_daily.find((x) => x.date === '2026-12-02');
  assert.equal(s.asleep_min, 480);                              // the nap still counts as sleep
  assert.ok(String(s.bed_at).startsWith('2026-12-01T15:10')); assert.ok(String(s.wake_at).startsWith('2026-12-01T22:10'), s.wake_at);   // 06:10 local, not 15:00
});

test('v0.10.3: scale screenshot reading — values checked against ranges, no weight = error, needs a token', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' }), img = 'A'.repeat(4000);
  assert.equal(g.call({ action: 'scaleRead', token: a.token, image: img }).error, 'no_key');
  g.props.GEMINI_API_KEY = 'GKEY';
  const reply = (o) => ({ code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) });
  g.setFetch(() => reply({ date: '2026-12-03', time: '07:12', name: 'Rey', weight_kg: 64.8, body_fat_pct: '27,4', muscle_kg: 44.6, body_water_pct: 51.2, visceral_fat: 8, bone_kg: 2.4, lean_kg: 47, bmi: 23.8, bmr_kcal: 1420 }));
  const r = g.call({ action: 'scaleRead', token: a.token, image: img });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual([r.reading.weight_kg, r.reading.body_fat_pct, r.reading.visceral_fat, r.reading.date, r.reading.time], [64.8, 27.4, 8, '2026-12-03', '07:12']);
  g.setFetch(() => reply({ weight_kg: 900, body_fat_pct: 140 }));
  assert.equal(g.call({ action: 'scaleRead', token: a.token, image: img }).error, 'no_weight');
  g.setFetch(() => reply({ weight_kg: 70, body_fat_pct: 140 }));
  assert.equal(g.call({ action: 'scaleRead', token: a.token, image: img }).reading.body_fat_pct, null);
  assert.equal(g.call({ action: 'scaleRead', image: img }).error, 'auth');
});

// ---- v0.11 ----
test('v0.11: badges are saved per profile; prefs and still_hr columns are accepted', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' }), b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  const r = g.call({ action: 'push', token: a.token, changes: { badges: [{ id: 'bdg-streak-2-abcdef12', key: 'streak', level: 2, earned_at: now(), updated_at: now() }, { id: 'bdg-noche-2026-abcdef12', key: 'noche', level: 2026, earned_at: now(), updated_at: now() }],
    stress_daily: [{ id: 'str-x-0001-2026-12-01', date: '2026-12-01', source: 'apple', score: 20, still_hr: 66, updated_at: now() }], profiles: [{ id: a.profileId, name: 'A', prefs: '{"mood":false,"together":true}', updated_at: now() }] } });
  assert.equal(r.accepted.length, 4, JSON.stringify(r.rejected));
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.badges.length, 2);
  assert.equal(g.call({ action: 'pull', token: b.token }).rows.badges.length, 0);
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.stress_daily[0].still_hr, 66);
});
test('v0.11: a tab with older columns (setup not run) is refused instead of filled in the wrong columns', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  g.sheets.reminders.data[0] = ['id', 'profile_id', 'title', 'category', 'time', 'days', 'start', 'end', 'enabled', 'updated_at', 'deleted', 'server_at'];   // 0.10 header
  const r = g.call({ action: 'push', token: a.token, changes: { reminders: [{ id: 'r-smart-dinner', title: 'Dinner', category: 'meals', time: '20:00', days: '1111111', enabled: true, updated_at: now() }] } });
  assert.equal(r.rejected[0].reason, 'run_setup'); assert.deepEqual(g.call({ action: 'pull', token: a.token }).rows.reminders, []);
  g.ctx.setup();
  assert.equal(g.call({ action: 'push', token: a.token, changes: { reminders: [{ id: 'r-smart-dinner', title: 'Dinner', category: 'meals', time: '20:00', days: '1111111', enabled: true, updated_at: now() }] } }).accepted.length, 1);
});
test('v0.11: together counts only when both profiles turned it on, and only counts leave the server', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' }), b = g.call({ action: 'createProfile', setupCode: code, name: 'B', pin: '2222' });
  const prefs = (tok, pid, on) => g.call({ action: 'push', token: tok, changes: { profiles: [{ id: pid, name: 'x', prefs: JSON.stringify({ together: on }), updated_at: now() }] } });
  const d = (id, date, kcal, food) => ({ id, date, meal: 'Lunch', name: food, food_id: food === 'Adobo' ? 'food-adobo-01' : '', qty: 1, unit: 'serving', kcal, updated_at: now() });
  g.call({ action: 'push', token: a.token, changes: { diary: [d('d-a-0000001', '2026-12-01', 1950, 'Adobo'), d('d-a-0000002', '2026-12-02', 900, 'Rice')], targets: [{ id: 'tg-a-000001', effective_from: '2026-01-01', kcal: 2000, steps: 8000, updated_at: now() }], activity_daily: [{ id: 'act-a-00000001', date: '2026-12-01', source: 'apple', steps: 9000, updated_at: now() }] } });
  g.call({ action: 'push', token: b.token, changes: { diary: [d('d-b-0000001', '2026-12-01', 1700, 'Adobo'), d('d-b-0000002', '2026-12-03', 1600, 'Rice')], targets: [{ id: 'tg-b-000001', effective_from: '2026-01-01', kcal: 1800, steps: 7000, updated_at: now() }], activity_daily: [{ id: 'act-b-00000001', date: '2026-12-01', source: 'apple', steps: 7500, updated_at: now() }] } });
  prefs(a.token, a.profileId, true);
  assert.deepEqual(g.call({ action: 'together', token: a.token }).counts, { tandem: 0, team: 0, sabay: 0, lakadtayo: 0 });   // B hasn't turned it on
  prefs(b.token, b.profileId, true);
  const r = g.call({ action: 'together', token: a.token });
  assert.deepEqual(r.counts, { tandem: 1, team: 1, sabay: 1, lakadtayo: 1 }); assert.equal(r.partners, 1);
  assert.ok(!JSON.stringify(r).includes('1700') && !JSON.stringify(r).includes('Adobo'));
  prefs(a.token, a.profileId, false); assert.equal(g.call({ action: 'together', token: a.token }).counts, null);
});
test('v0.11: smart meal reminders are skipped when that meal is already logged', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  g.props.VAPID_PUBLIC = 'BPUB'; g.props.PUSH_SECRET = 's3cret-s3cret-s3cret';
  g.call({ action: 'pushSubscribe', token: a.token, sub: { endpoint: 'https://web.push.apple.com/1', keys: { p256dh: 'P', auth: 'A' } } });
  g.call({ action: 'push', token: a.token, changes: { reminders: [{ id: 'r-smart-dinner', title: 'Dinner', category: 'meals', meal: 'Dinner', smart: true, time: '20:00', days: '1111111', start: '', end: '', enabled: true, updated_at: now() },
    { id: 'r-smart-lunch', title: 'Lunch', category: 'meals', meal: 'Lunch', smart: true, time: '20:00', days: '1111111', start: '', end: '', enabled: true, updated_at: now() }],
    diary: [{ id: 'd-lunch-0000001', date: '2026-12-02', meal: 'Lunch', name: 'Adobo', qty: 1, unit: 'serving', kcal: 500, updated_at: now() }] } });
  g.props.PUSH_LAST = '2026-12-02T11:58:00Z';
  const items = JSON.parse(JSON.stringify(g.ctx.pushDue_(new Date('2026-12-02T12:00:20Z')))).items;   // 20:00 Manila
  assert.deepEqual(items.map((i) => i.payload.body), ['Dinner isn’t logged yet · 20:00']);
});
test('v0.12: reminders for someone else: stored as theirs, only the sender can change them, recipient can opt out', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'Chichay', pin: '1111' });
  const b = g.call({ action: 'createProfile', setupCode: code, name: 'Gina', pin: '2222' });
  const c = g.call({ action: 'createProfile', setupCode: code, name: 'Third', pin: '3333' });
  const rem = { id: 'r-for-gina-0001', title: 'Vitamins', category: 'supplements', time: '08:00', days: '1111111', start: '', end: '', enabled: true, updated_at: now() };
  assert.ok(g.call({ action: 'remindSave', token: a.token, to: b.profileId, reminder: rem }).ok);
  const got = g.call({ action: 'pull', token: b.token }).rows.reminders;
  assert.equal(got.length, 1); assert.equal(got[0].by, a.profileId);
  const list = g.call({ action: 'remindList', token: a.token });
  assert.deepEqual(list.sent.map((r) => r.id), ['r-for-gina-0001']); assert.deepEqual(list.people.map((p) => p.name).sort(), ['Gina', 'Third']);
  // someone else can't take it over, and nobody can send to themselves
  assert.equal(g.call({ action: 'remindSave', token: c.token, to: b.profileId, reminder: { ...rem, title: 'x', updated_at: now() } }).error, 'forbidden');
  assert.equal(g.call({ action: 'remindSave', token: a.token, to: a.profileId, reminder: rem }).error, 'no_profile');
  // push text names the sender
  g.props.VAPID_PUBLIC = 'BPUB'; g.props.PUSH_SECRET = 's3cret-s3cret-s3cret';
  g.call({ action: 'pushSubscribe', token: b.token, sub: { endpoint: 'https://web.push.apple.com/g', keys: { p256dh: 'P', auth: 'A' } } });
  g.props.PUSH_LAST = '2026-12-02T23:58:00Z';
  let items = JSON.parse(JSON.stringify(g.ctx.pushDue_(new Date('2026-12-03T00:00:20Z')))).items;   // 08:00 Manila
  assert.deepEqual(items.map((i) => i.payload.body), ['Chichay reminds you · Supplements · 08:00']);
  // recipient turns off reminders from others: nothing sent, and new ones are refused
  const me = g.call({ action: 'pull', token: b.token }).rows.profiles.find((p) => p.id === b.profileId);
  g.call({ action: 'push', token: b.token, changes: { profiles: [{ ...me, prefs: JSON.stringify({ fromOthers: false }), updated_at: now() }] } });
  g.props.PUSH_LAST = '2026-12-03T23:58:00Z';
  items = JSON.parse(JSON.stringify(g.ctx.pushDue_(new Date('2026-12-04T00:00:20Z')))).items;
  assert.equal(items.length, 0);
  assert.equal(g.call({ action: 'remindSave', token: a.token, to: b.profileId, reminder: { ...rem, id: 'r-for-gina-0002', updated_at: now() } }).error, 'not_allowed');
  // the sender can still delete it
  assert.ok(g.call({ action: 'remindSave', token: a.token, to: b.profileId, reminder: { ...rem, deleted: true, updated_at: now() } }).ok);
  assert.equal(g.call({ action: 'remindList', token: a.token }).sent.length, 0);
});
test('v0.12: foods keep a chosen icon', () => {
  const { g, code } = fresh();
  const a = g.call({ action: 'createProfile', setupCode: code, name: 'A', pin: '1111' });
  g.call({ action: 'push', token: a.token, changes: { foods: [{ id: 'f-adobo-0001', name: 'Adobo', kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: 200, icon: 'chicken', updated_at: now() }] } });
  assert.equal(g.call({ action: 'pull', token: a.token }).rows.foods[0].icon, 'chicken');
});
