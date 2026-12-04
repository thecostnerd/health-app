// v0.10 end-to-end checks in headless Chrome against the real Code.gs (dev-server.js must be running):
// meal plan (plan from library, tick, skip, extra, copy the day before, calorie card), Me + Appearance,
// Trends steps totals with two rows per day, dense year chart, sleep score and stress screen.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const assert = require('assert');
const APP = 'http://localhost:8080/', API = 'http://localhost:8081/';
let step = 0; const log = (m) => console.log(String(++step).padStart(2, '0'), m);
const sheets = async () => (await fetch(API + '__sheets')).json();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { window.__noTour = true; window.__noCelebrate = true; });   // v0.10.3: the first-run tour would cover the screens under test
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); global.__pg = page; global.__errs = errors;
  await page.goto(APP); await page.fill('#apiurl', API); await page.click('button:has-text("Connect")');
  await page.waitForSelector('text=/Create a profile|New profile/'); if (await page.isVisible('button:has-text("New profile")')) await page.click('button:has-text("New profile")');
  const code = (await (await fetch(API + '__setupcode')).json()).code;
  await page.fill('#name', 'Vee'); await page.fill('#newpin', '1357'); await page.fill('#newpin2', '1357'); await page.fill('#code', code); await page.click('button:has-text("Create profile")');
  await page.waitForSelector('h1:has-text("Hi,")');
  const synced = () => page.waitForFunction(() => { const i = window.__syncInternals(); return !i.timer && !i.running && i.state.status === 'idle' && i.state.pending === 0; }, null, { timeout: 20000, polling: 250 });
  // Seed: foods in the shared library, a year of steps (plus an empty Shortcut row on each of the last 7 days) and sleep
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('healthapp'); q.onsuccess = () => r(q.result); });
    const pid = (await new Promise((r) => { const q = db.transaction('meta').objectStore('meta').get('session'); q.onsuccess = () => r(q.result); })).profileId;
    const pad = (n) => String(n).padStart(2, '0'), iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), t = new Date().toISOString();
    const put = (tb, rows) => new Promise((r) => { const tx = db.transaction(tb, 'readwrite'); rows.forEach((x) => tx.objectStore(tb).put({ profile_id: pid, updated_at: t, deleted: false, ...x })); tx.oncomplete = r; });
    await put('foods', [{ id: 'food-e2e-adobo', name: 'Chicken adobo E2E', kind: 'ingredient', ref_qty: 100, ref_unit: 'g', kcal: 210, p: 20, c: 3, f: 13, fib: 0.3, fav: true }, { id: 'food-e2e-banana', name: 'Banana E2E', kind: 'ingredient', ref_qty: 100, ref_unit: 'g', kcal: 89, p: 1, c: 23, f: 0.3, fib: 2.6, piece_g: 118 }]);
    const act = [], slp = [];
    for (let i = 0; i < 365; i++) { const d = new Date(); d.setDate(d.getDate() - i); const ds = iso(d); act.push({ id: 'act-apple-' + pid + '-' + ds, date: ds, source: 'apple', steps: 8000, synced_at: '2026-01-01T00:00:00Z' });
      if (i < 7) act.push({ id: 'act-shortcut-' + pid + '-' + ds, date: ds, source: 'shortcut', steps: null, active_kcal: 300, synced_at: '2026-12-31T00:00:00Z' });
      const b = new Date(d); b.setDate(b.getDate() - 1); b.setHours(23, 0, 0, 0); slp.push({ id: 'slp-apple-' + pid + '-' + ds, date: ds, source: 'apple', asleep_min: 450, deep_min: 80, rem_min: 100, light_min: 270, awake_min: 15, bed_at: b.toISOString(), wake_at: new Date(b.getTime() + 465 * 60000).toISOString(), synced_at: t }); }
    await put('activity_daily', act); await put('sleep_daily', slp);
    await put('weights', [20, 15, 10, 5, 1].map((n, i) => { const d = new Date(); d.setDate(d.getDate() - n); return { id: 'w-e2e-' + i, date: iso(d), kg: 70 - i * 0.4 }; }));
  });
  await page.reload(); await page.waitForSelector('h1:has-text("Hi,")');
  // Steps: 7 days with an empty second row per day → total 56,000
  await page.click('nav >> text=Trends'); await page.click('.metg button:has-text("Steps")');
  await page.click('.per .pm'); await page.click('.pc:has-text("7 days")'); await page.click('.sheet button.btn:has-text("Apply")');
  await page.waitForSelector('.st:has-text("56,000")'); log('Trends → Steps, 7 days: total 56,000 and average 8,000 even with an empty Shortcut row on each day');
  // Dense year chart: 365 day columns drawn
  await page.click('.metg button:has-text("Sleep")'); await page.click('.per .pm'); await page.click('.pc:has-text("Year")'); await page.click('.sheet .segs button:has-text("D")'); await page.click('.sheet button.btn:has-text("Apply")');
  const cols = await page.locator('.bars.dense svg rect').count(); assert.ok(cols >= 360, 'columns ' + cols);
  await page.click('.chip:has-text("Score")'); await page.waitForSelector('text=Chichay Sleep Score'); log('Year by day: ' + cols + ' visible columns with a 7-day average line; Sleep chart switches to Score');
  // Sleep score card
  await page.click('main button:has-text("Sleep details")'); await page.waitForSelector('.sscard'); const sc = await page.textContent('.sscard'); assert.match(sc, /Duration[\s\S]*Continuity[\s\S]*Regularity[\s\S]*Sleep stages/);
  await page.click('.sscard button:has-text("How it")'); await page.waitForSelector('text=How Chichay scores sleep'); await page.keyboard.press('Escape');
  log('Sleep screen shows the Chichay Sleep Score with its four parts and the explanation');
  await page.click('button[role=tab]:has-text("Stress")'); await page.waitForSelector('text=No stress score yet'); log('Stress tab explains what it needs when there is no heart rate yet');
  // Meal plan
  await page.click('nav >> text=Log'); await page.click('.lsw button:has-text("Meal plan")'); await page.waitForSelector('text=Nothing planned for this day');
  await page.click('.pmeal:has(b:has-text("Lunch")) .pmadd'); await page.click('.li:has-text("Chicken adobo E2E") button:has-text("Add")'); await page.keyboard.press('Escape');
  await page.click('.pmeal:has(b:has-text("Snacks")) .pmadd'); await page.click('.li:has-text("Banana E2E") button:has-text("Add")'); await page.keyboard.press('Escape');
  await page.waitForSelector('text=0 of 2');
  await page.click('.prow:has-text("Chicken adobo E2E") .pchk'); await page.waitForSelector('text=1 of 2');
  await page.click('.prow:has-text("Banana E2E") .pskip'); await page.waitForSelector('.prow.sk:has-text("Banana E2E")');
  log('Meal plan: 2 foods planned from the library; ticking logs adobo, Skip crosses out the banana');
  await page.click('.lsw button:has-text("Food log")'); await page.waitForSelector('text=Chicken adobo E2E');
  await page.goto(APP); await page.waitForSelector('h1:has-text("Hi,")');
  await page.waitForSelector('.calplan:has-text("Plan 315")'); await page.waitForSelector('.calplan:has-text("1 of 2 eaten")'); await page.waitForSelector('.cstats.c4:has-text("planned")');
  log('Calories card: plan band, “Plan 315 · 1 of 2 eaten”, and planned in the numbers row');
  await synced(); const sh = await sheets(), col = (t, c) => sh[t][0].indexOf(c);
  const plans = sh.meal_plan.slice(1), eatenRow = sh.diary.slice(1).find((r) => r[col('diary', 'name')] === 'Chicken adobo E2E');
  assert.equal(plans.length, 2); assert.deepEqual(plans.map((r) => r[col('meal_plan', 'status')]).sort(), ['eaten', 'skipped']);
  assert.ok(eatenRow && plans.some((r) => r[col('meal_plan', 'id')] === eatenRow[col('diary', 'plan_id')]));
  log('meal plan (eaten + skipped) and the plan-linked diary entry synced to the Sheet');
  // Me + Appearance
  await page.click('nav >> text=Me'); await page.waitForSelector('text=Daily targets'); for (const r of ['Targets & calculator', 'Meal plan', 'Watch & health', 'Reminders', 'Appearance', 'Profile picture', 'Units', 'Privacy, backup & data', 'Help & quick tour', 'Sign out']) assert.ok(await page.isVisible('.megr button:has-text("' + r + '")'), r);
  await page.click('.megr button:has-text("Appearance")'); assert.equal(await page.locator('.accsw').count(), 59); assert.equal(await page.locator('.arcsw').count(), 38);
  await page.click('button[aria-label="Calamansi theme"]'); await page.waitForFunction(() => document.body.className.includes('g-calamansi'));
  await page.click('button[aria-label="Rainbow arc"]');
  log('Me: every setting row present; Appearance has 59 app colours and 38 arc colours; Calamansi applied');
  // v0.10.1: Trends opens with section tabs; tiles in a 3-column grid
  await page.click('nav >> text=Trends'); await page.waitForSelector('button[role=tab]:has-text("Stress")');
  const xs = await page.$$eval('.metg .met', (els) => els.slice(0, 3).map((e) => Math.round(e.getBoundingClientRect().left)));
  assert.ok(xs[0] < xs[1] && xs[1] < xs[2], 'tiles side by side ' + xs);
  await page.click('button[role=tab]:has-text("Steps")'); await page.waitForSelector('text=Total steps');
  log('Trends: section tabs on the first screen (Steps opens the Steps screen); tiles side by side ' + xs.join(' / '));
  // v0.10.1: planned amount
  await page.click('nav >> text=Log'); await page.click('.lsw button:has-text("Meal plan")');
  await page.click('.pmeal:has(b:has-text("Dinner")) .pmadd'); await page.click('.paf:has-text("Chicken adobo E2E") .li'); await page.fill('.pafx .amin', '130');
  await page.click('.pafx button.btn'); await page.keyboard.press('Escape');
  await page.waitForSelector('.pmeal:has(b:has-text("Dinner")) .prow:has-text("130 g")');
  await page.click('.pmeal:has(b:has-text("Dinner")) .prow .pbody'); await page.fill('.amted >> nth=0 >> .amin', '150'); await page.click('button:has-text("Save plan")');
  await page.waitForSelector('.pmeal:has(b:has-text("Dinner")) .prow:has-text("150 g")'); await page.waitForSelector('.pmeal:has(b:has-text("Dinner")) .pkc:has-text("315")');
  log('Meal plan: added adobo at 130 g, then changed the plan to 150 g (315 kcal)');
  // v0.10.1: logging streak on the Calories card
  await page.click('nav >> text=Today'); await page.waitForSelector('.cstreak:has-text("1")'); await page.click('.cstreak'); await page.waitForSelector('text=Logging streak'); await page.keyboard.press('Escape');
  log('Calories card shows the logging streak badge; tapping it opens the last 14 days');
  // v0.10.1: Apple Health export with heart rate → stress scores
  const pad = (n) => String(n).padStart(2, '0'), at = (daysAgo, h, m) => { const d = new Date(Date.now() - daysAgo * 864e5); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(h) + ':' + pad(m) + ':00 ' + (() => { const o = -d.getTimezoneOffset(); return (o >= 0 ? '+' : '-') + pad(Math.floor(Math.abs(o) / 60)) + pad(Math.abs(o) % 60); })(); };
  let xml = '<?xml version="1.0"?>\n<HealthData>\n';
  const rec = (t, s, e, v, u) => `<Record type="${t}" sourceName="Vee’s Apple Watch" unit="${u}" startDate="${s}" endDate="${e}" value="${v}"/>\n`;
  for (let day = 10; day >= 1; day--) { for (let h = 7; h < 23; h++) for (let m = 0; m < 60; m += 10) xml += rec('HKQuantityTypeIdentifierHeartRate', at(day, h, m), at(day, h, m), h >= 9 && h < 17 ? 78 : 63, 'count/min'); xml += rec('HKQuantityTypeIdentifierRestingHeartRate', at(day, 7, 0), at(day, 7, 0), 58, 'count/min'); }
  xml += '</HealthData>\n'; require('fs').writeFileSync('/tmp/export.xml', xml);
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Watch & health")'); await page.waitForSelector('text=Heart rate for the stress score');
  await page.click('.li:has-text("Apple Health history")'); await page.click('.sheet button:has-text("Set up import")'); await page.setInputFiles('input[type=file][accept*=".zip"]', '/tmp/export.xml');
  await page.click('button.btn:has-text("Import")'); await page.waitForSelector('.okbox:has-text("heart rate on 10 days (3 stress scores")', { timeout: 30000 });
  await synced(); const sh2 = await sheets(); const sc2 = sh2.stress_daily.slice(1).filter((r) => r[sh2.stress_daily[0].indexOf('source')] === 'apple_health');
  assert.equal(sc2.length, 10);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.click('nav >> text=Trends'); await page.click('button[role=tab]:has-text("Stress")'); await page.waitForSelector('text=Chichay Stress');
  log('Apple Health export with 10 days of heart rate: 10 stress days synced, 3 scored (7 build the baseline), Stress screen shows the score');
  // v0.10.2: earlier stress days and sleep nights; weight as a line
  await page.click('.hnav button[aria-label="Earlier day"]'); const sd = await page.textContent('.hnav'); assert.ok(!/Today so far/.test(sd)); await page.waitForSelector('.hnav .hnow');
  await page.click('.hnav .hnow'); await page.waitForSelector('.hnav button[aria-label="Later day"][disabled]');
  await page.click('button[role=tab]:has-text("Sleep")'); await page.waitForSelector('.sscard .hnav');
  const n1 = await page.textContent('.sscard .hnav .f1'); await page.click('.sscard .hnav button[aria-label="Earlier night"]'); await page.click('.sscard .hnav button[aria-label="Earlier night"]');
  const n2 = await page.textContent('.sscard .hnav .f1'); assert.notEqual(n1, n2); assert.match(n2, /2 nights before the latest/);
  const bars = page.locator('.sscard .bars'); await bars.scrollIntoViewIfNeeded(); const box = await bars.boundingBox(); await bars.click({ position: { x: 4, y: box.height - 4 } }); await page.waitForTimeout(300);
  assert.match(await page.textContent('.sscard .hnav .f1'), /29 nights before the latest/);
  log('Stress and Sleep score cards step back to earlier days (‹ ›, Latest) and a tapped bar shows that night');
  await page.click('button[role=tab]:has-text("Overview")'); await page.click('.metg button:has-text("Weight")');
  await page.waitForSelector('svg[aria-label^="Line chart"] circle'); assert.equal(await page.locator('svg[aria-label^="Line chart"] circle').count(), 5);
  log('Trends → Weight is a line chart with a dot for each weigh-in');
  // v0.10.3: sleep stages follow the chosen night; stress block labels
  await page.click('nav >> text=Trends'); await page.click('button[role=tab]:has-text("Sleep")'); await page.waitForSelector('.card:has(.b:text-is("Sleep stages")) .hnav');
  await page.click('.card:has(.b:text-is("Sleep stages")) .hnav button[aria-label="Earlier night"]');
  const st1 = await page.textContent('.card:has(.b:text-is("Sleep stages")) .hnav .f1'), sc1 = await page.textContent('.sscard .hnav .f1');
  assert.match(st1, /Night ending/); assert.ok(sc1.startsWith(st1.slice(0, 16)), sc1 + ' / ' + st1);
  log('Sleep stages card steps back too, and the Sleep Score card shows the same night (' + st1.replace(/\s+/g, ' ') + ')');
  await page.click('button[role=tab]:has-text("Stress")'); const strip = page.locator('.sstrip'); await strip.scrollIntoViewIfNeeded(); const sb = await strip.boundingBox();
  await page.mouse.move(sb.x + sb.width * 0.5, sb.y + sb.height / 2); await page.mouse.down(); await page.waitForSelector('.ctip'); const tip = await page.textContent('.ctip'); await page.mouse.up();
  assert.match(tip, /\d+:\d\d (am|pm) – \d+:\d\d (am|pm) · /); log('Stress “Through the day”: holding a block shows ' + tip.replace(/\s+/g, ' '));
  // v0.10.3: plan ahead; fiber on logged items
  await page.click('nav >> text=Log'); await page.waitForSelector('text=Fib'); log('Food log items show fiber (Fib)');
  await page.click('.lsw button:has-text("Meal plan")'); await page.click('.week .wd.fut >> nth=1'); await page.waitForSelector('.plfut');
  await page.click('.pmeal:has(b:has-text("Breakfast")) .pmadd'); await page.click('.li:has-text("Banana E2E") button:has-text("Add")'); await page.keyboard.press('Escape');
  await page.waitForSelector('.prow:has-text("Banana E2E") .pchk.fut'); assert.equal(await page.locator('.prow:has-text("Banana E2E") .pskip').count(), 0);
  log('Meal plan: a future day can be chosen and planned (ticking waits for the day)');
  // v0.10.3: shared scale — typed in, and the screenshot path explains a missing Gemini key
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Watch & health")'); await page.click('.li:has-text("Smart scale")'); await page.click('.sharebox button:has-text("Type it in")');
  await page.fill('input[aria-label="kg"]', '64.8'); await page.fill('input[aria-label="body_fat"]', '27.4'); await page.click('button:has-text("Save weigh-in")'); await page.waitForSelector('text=Weigh-in saved');
  await page.click('.sharebox button:has-text("Read a Eufy screenshot")');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'); require('fs').writeFileSync('/tmp/shot.png', png);
  await page.setInputFiles('.sheet input[type=file]', '/tmp/shot.png'); await page.waitForSelector('.warnbox'); const warn = await page.textContent('.warnbox'); await page.keyboard.press('Escape');
  await synced(); const sh3 = await sheets(), wc = sh3.weights[0], mc = sh3.measures[0];
  assert.ok(sh3.weights.slice(1).some((r) => String(r[wc.indexOf('id')]).startsWith('w-eufy-') && Number(r[wc.indexOf('kg')]) === 64.8));
  assert.ok(sh3.measures.slice(1).some((r) => String(r[mc.indexOf('id')]).startsWith('m-eufy-') && r[mc.indexOf('site')] === 'body_fat'));
  log('Shared scale: typed weigh-in saved to Weight and Body; screenshot reading says: ' + warn.slice(0, 60) + '…');
  // v0.10.3: quick tour on a brand-new profile
  const ctx2 = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(APP); await p2.fill('#apiurl', API); await p2.click('button:has-text("Connect")'); await p2.waitForSelector('text=/Create a profile|New profile/'); if (await p2.isVisible('button:has-text("New profile")')) await p2.click('button:has-text("New profile")');
  const code2 = (await (await fetch(API + '__setupcode')).json()).code;
  await p2.fill('#name', 'Tess'); await p2.fill('#newpin', '2468'); await p2.fill('#newpin2', '2468'); await p2.fill('#code', code2); await p2.click('button:has-text("Create profile")');
  await p2.waitForSelector('.tour'); await p2.click('.tournext'); await p2.waitForSelector('.tourhole'); await p2.click('.tourskip'); await p2.waitForSelector('.tour', { state: 'detached' });
  await p2.reload(); await p2.waitForSelector('h1:has-text("Hi,")'); await p2.waitForTimeout(1500); assert.equal(await p2.locator('.tour').count(), 0);
  await p2.click('nav >> text=Me'); await p2.click('.megr button:has-text("Help & quick tour")'); await p2.waitForSelector('.tour');
  log('Quick tour: shows on a new profile, Skip ends it for good, Me → Help & quick tour replays it');
  assert.deepEqual(errors, []); log('no script errors');
  console.log('V0.10 E2E PASSED'); await browser.close();
})().catch(async (e) => { console.error('V0.10 E2E FAILED:', e.message); try { await global.__pg.screenshot({ path: '/tmp/e2efail.png' }); console.error('errors', JSON.stringify(global.__errs)); } catch (x) {} process.exit(1); });
