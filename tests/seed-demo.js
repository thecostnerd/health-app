// Seeds a realistic demo profile (70 days of meals, watch data, weigh-ins, body fat, food library) into the running app. Used by e2e-v012.js and the screenshot scripts. Returns { browser, ctx, page }.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const APP = 'http://localhost:8080/', API = 'http://localhost:8081/';
module.exports = async function ready(opts = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Manila', colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(() => { window.__noTour = true; });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await page.goto(APP); await page.fill('#apiurl', API); await page.click('button:has-text("Connect")');
  await page.waitForSelector('text=/Create a profile|New profile/'); if (await page.isVisible('button:has-text("New profile")')) await page.click('button:has-text("New profile")');
  const code = (await (await fetch(API + '__setupcode')).json()).code;
  await page.fill('#name', opts.name || 'Chichay'); await page.fill('#newpin', '1357'); await page.fill('#newpin2', '1357'); await page.fill('#code', code); await page.click('button:has-text("Create profile")');
  await page.waitForSelector('h1:has-text("Hi,")');
  await page.evaluate(async (o) => {
    const db = await new Promise((r) => { const q = indexedDB.open('healthapp'); q.onsuccess = () => r(q.result); });
    const pid = (await new Promise((r) => { const q = db.transaction('meta').objectStore('meta').get('session'); q.onsuccess = () => r(q.result); })).profileId;
    const pad = (n) => String(n).padStart(2, '0'), iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), t = new Date().toISOString();
    const put = (tb, rows) => new Promise((r) => { const tx = db.transaction(tb, 'readwrite'); rows.forEach((x) => tx.objectStore(tb).put({ profile_id: pid, updated_at: t, deleted: false, ...x })); tx.oncomplete = r; });
    const today = iso(new Date());
    await put('targets', [{ id: 'tg-1', effective_from: '2026-01-01', kcal: 2000, p: 110, c: 220, f: 60, fib: 28, steps: 8000, water_ml: 2000, sleep_min: 480, goal_kg: 60, src: '{}' }]);
    const diary = [], act = [], slp = [], str = [], wts = [], water = [], meas = [];
    const M = [['Breakfast', 7, 40, [['Tapsilog', 520, 32, 52, 18, 1.2], ['Kape', 60, 1, 8, 2, 0]]], ['Lunch', 12, 20, [['Chicken adobo', 420, 34, 6, 28, 0.6], ['Rice, 1 cup', 240, 4, 53, 0.4, 0.6]]], ['Snacks', 15, 30, [['Saba con yelo', 180, 2, 40, 1, 3]]], ['Dinner', 19, 10, [['Sinigang na baboy', 380, 26, 12, 24, 3.4], ['Rice, 1 cup', 240, 4, 53, 0.4, 0.6]]]];
    for (let i = 0; i < 70; i++) { const d = new Date(); d.setDate(d.getDate() - i); const ds = iso(d), dow = d.getDay();
      if (i > 0 && i % 23 === 11) continue;   // an occasional missed day
      M.forEach(([meal, hh, mm, items]) => { if (i === 0 && (meal === 'Dinner' || meal === 'Snacks')) return; items.forEach((it, j) => { const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm + j);
        const extra = (dow === 6 || dow === 0) && meal === 'Lunch' ? 1.6 : 1, k = Math.round(it[1] * extra * (0.9 + ((i * 7 + j) % 5) / 20));
        diary.push({ id: 'd-' + i + '-' + meal + '-' + j, date: ds, meal, name: it[0], food_id: 'f-' + it[0].toLowerCase().replace(/[^a-z]+/g, '-'), qty: 1, unit: 'serving', grams: 200, kcal: k, p: it[2], c: it[3], f: it[4], fib: it[5], origin: j === 1 && i % 9 === 0 ? 'ai' : 'manual', logged_at: at.toISOString() }); }); });
      act.push({ id: 'act-apple-' + pid + '-' + ds, date: ds, source: 'apple', steps: 4500 + ((i * 2731) % 9000), distance_m: 3500 + ((i * 1931) % 7000), active_kcal: 280 + ((i * 37) % 260), exercise_min: 10 + ((i * 7) % 40), synced_at: t });
      const b = new Date(d); b.setDate(b.getDate() - 1); b.setHours(22, 40 + (i % 5) * 10, 0, 0); const as = 360 + ((i * 29) % 130);
      slp.push({ id: 'slp-apple-' + pid + '-' + ds, date: ds, source: 'apple', asleep_min: as, deep_min: Math.round(as * 0.16), rem_min: Math.round(as * 0.22), light_min: Math.round(as * 0.62), awake_min: 15 + (i % 4) * 6, bed_at: b.toISOString(), wake_at: new Date(b.getTime() + (as + 20) * 60000).toISOString(), synced_at: t });
      const blocks = 'z'.repeat(26) + '0'.repeat(6) + 'a'.repeat(3) + '10011010'.repeat(4) + '0121'.repeat(4) + 'aa' + '10000'.repeat(3) + '000';
      str.push({ id: 'str-apple-' + pid + '-' + ds, date: ds, source: 'apple', score: 22 + ((i * 13) % 35), day_score: 30, night_score: 10, rest_min: 300, low_min: 240, med_min: 60, high_min: 15, active_min: 75, blocks: blocks.slice(0, 96), rhr: 58, sleep_hr: 55, base_rhr: 59, base_sleep_hr: 54, baseline_days: 30, still_hr: 66, synced_at: t });
      if (i % 4 === 0) { wts.push({ id: 'w-' + i, date: ds, kg: Math.round((64.2 + i * 0.045) * 10) / 10 }); meas.push({ id: 'm-bf-' + i, date: ds, site: 'body_fat', value: 27 + i * 0.03 }); }
      if (i < 20) water.push({ id: 'wa-' + i, date: ds, time: '10:00', ml: i % 3 ? 2000 : 1500 });
    }
    const seen = {}; const foods = [];
    M.forEach(([, , , items]) => items.forEach((it) => { const id = 'f-' + it[0].toLowerCase().replace(/[^a-z]+/g, '-'); if (seen[id]) return; seen[id] = 1; foods.push({ id, name: it[0], kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: it[1] / 2, p: it[2] / 2, c: it[3] / 2, f: it[4] / 2, fib: it[5] / 2, custom_name: 'serving', custom_g: 200, origin: 'manual' }); }));
    foods.push({ id: 'f-skyflakes', name: 'Skyflakes crackers', kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: 452, p: 9, c: 70, f: 15, fib: 2, custom_name: 'pack', custom_g: 25, origin: 'off', barcode: '4800016644504' });
    await put('foods', foods);
    await put('diary', diary); await put('activity_daily', act); await put('sleep_daily', slp); await put('stress_daily', str); await put('weights', wts); await put('water', water); await put('measures', meas);
    await new Promise((r) => { const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').put(['analytics', 'plan', 'water'], 'explored:' + pid); tx.objectStore('meta').put(o.recapSeen ? 'x' : '', 'recapSeen:' + pid); tx.oncomplete = r; });
  }, opts);
  await page.reload(); await page.waitForSelector('h1:has-text("Hi,")'); await page.waitForTimeout(2500);
  return { browser, ctx, page };
};
