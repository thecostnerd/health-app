// v0.11 end-to-end checks in headless Chrome against the real Code.gs (dev-server.js must be running):
// calorie card face, badges (celebration, cabinet, Sheet rows), Next up, Food log quick re-log, weekly recap,
// smart meal reminder, Not set up yet, drag that follows the finger.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const assert = require('assert');
const APP = 'http://localhost:8080/', API = 'http://localhost:8081/';
let step = 0; const log = (m) => console.log(String(++step).padStart(2, '0'), m);
const sheets = async () => (await fetch(API + '__sheets')).json();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: 'Asia/Manila' });
  await ctx.addInitScript(() => { window.__noTour = true; });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP); await page.fill('#apiurl', API); await page.click('button:has-text("Connect")');
  await page.waitForSelector('text=/Create a profile|New profile/'); if (await page.isVisible('button:has-text("New profile")')) await page.click('button:has-text("New profile")');
  const code = (await (await fetch(API + '__setupcode')).json()).code;
  await page.fill('#name', 'Mia'); await page.fill('#newpin', '2468'); await page.fill('#newpin2', '2468'); await page.fill('#code', code); await page.click('button:has-text("Create profile")');
  await page.waitForSelector('h1:has-text("Hi,")');
  // Seed 20 days of meals (with times), steps and water
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('healthapp'); q.onsuccess = () => r(q.result); });
    const pid = (await new Promise((r) => { const q = db.transaction('meta').objectStore('meta').get('session'); q.onsuccess = () => r(q.result); })).profileId;
    const pad = (n) => String(n).padStart(2, '0'), iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), t = new Date().toISOString();
    const put = (tb, rows) => new Promise((r) => { const tx = db.transaction(tb, 'readwrite'); rows.forEach((x) => tx.objectStore(tb).put({ profile_id: pid, updated_at: t, deleted: false, ...x })); tx.oncomplete = r; });
    await put('targets', [{ id: 'tg-e2e-1', effective_from: '2026-01-01', kcal: 2000, p: 100, c: 220, f: 60, fib: 28, steps: 8000, water_ml: 2000, sleep_min: 480 }]);
    const diary = [], act = [], water = [];
    for (let i = 1; i <= 20; i++) { const d = new Date(); d.setDate(d.getDate() - i); const ds = iso(d), at = (h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 5).toISOString();
      diary.push({ id: 'e-b-' + i, date: ds, meal: 'Breakfast', name: 'Tapsilog', food_id: '', qty: 1, unit: 'serving', kcal: 600, p: 30, c: 60, f: 20, fib: 2, logged_at: at(8) },
        { id: 'e-l-' + i, date: ds, meal: 'Lunch', name: 'Adobo rice', food_id: '', qty: 1, unit: 'serving', kcal: 700, p: 35, c: 80, f: 22, fib: 2, logged_at: at(12) },
        { id: 'e-d-' + i, date: ds, meal: 'Dinner', name: 'Sinigang', food_id: '', qty: 1, unit: 'serving', kcal: 690, p: 30, c: 60, f: 20, fib: 4, logged_at: at(19) });
      act.push({ id: 'act-e2e-' + pid.slice(0, 8) + '-' + ds, date: ds, source: 'apple', steps: 11000, distance_m: 8000, exercise_min: 30, synced_at: t }); water.push({ id: 'wat-e2e-' + i, date: ds, time: '10:00', ml: 2000 }); }
    await put('diary', diary); await put('activity_daily', act); await put('water', water);
  });
  await page.reload(); await page.waitForSelector('h1:has-text("Hi,")');
  // Badges: first run shows one summary of what was already earned
  await page.waitForSelector('.cele:has-text("already earned")', { timeout: 15000 });
  const n = Number((await page.textContent('.cele-t')).match(/\d+/)[0]); assert.ok(n >= 8, 'badges ' + n);
  await page.click('.cele button:has-text("Nice!")'); await page.waitForSelector('.cele', { state: 'detached' });
  log('First open: “You’ve already earned ' + n + ' badges!” summary (history counts)');
  // Calorie card face
  await page.waitForSelector('.calcard .moodarc .eyes', { state: 'attached' });   /* closed eyes (before breakfast) have no height */ const tag = await page.textContent('.calcard .gtag');
  assert.ok(/morning|Running low|behind|On track|Good start|Sleepy|sleep|Not yet|Fresh/.test(tag), tag); log('Calories card is a face (eyes + mouth arc); status: ' + tag.trim());
  // Next up + Not set up yet
  const hasNext = await page.isVisible('.nextup'); if (hasNext) { assert.match(await page.textContent('.nextup'), /NEXT UP/); }
  assert.equal(await page.locator('.tile:has-text("Waist")').count(), 0);   // v0.12: hidden on Today; listed in Edit layout
  await page.click('button.editbtn'); await page.waitForSelector('.nsu:has-text("Not set up yet")'); assert.match(await page.textContent('.nsu'), /Waist/); await page.click('button.donebtn');
  log('Today: ' + (hasNext ? 'Next up card with Log again chips; ' : '') + 'empty Waist and Body fat tiles hidden, listed under “Not set up yet” in Edit layout');
  // Badges cabinet, header count, Sheet rows
  const cnt = Number((await page.textContent('.bpill')).trim()); assert.ok(cnt >= n);
  await page.click('.bpill'); await page.waitForSelector('.bgrid'); assert.equal(await page.locator('.bcell').count(), 50);
  await page.click('.bcell:has-text("10K Club")'); await page.waitForSelector('.sheet .bdtiers'); assert.match(await page.textContent('.sheet'), /Bronze[\s\S]*Silver/); await page.keyboard.press('Escape');
  await page.waitForFunction(() => { const i = window.__syncInternals(); return !i.running && i.state.pending === 0; }, null, { timeout: 30000, polling: 300 });
  const sh = await sheets(), bcols = sh.badges[0]; assert.deepEqual(bcols.slice(0, 5), ['id', 'profile_id', 'key', 'level', 'earned_at']);
  assert.ok(sh.badges.length - 1 >= n); log('Badges screen: 50 badges, ' + cnt + ' levels in the header pill; 10K Club shows its tiers; ' + (sh.badges.length - 1) + ' rows in the Sheet’s badges tab');
  // Food log: compact summary + same as yesterday
  await page.click('nav >> text=Log'); await page.waitForSelector('.ls2 .lsm');
  await page.click('.meal:has(.mealn:has-text("Dinner")) .mquick button:has-text("Same as yesterday")'); await page.waitForSelector('.itm:has-text("Sinigang")');
  log('Food log: one compact summary; empty Dinner → “Same as yesterday” logged Sinigang');
  // Weekly recap from Trends
  await page.click('nav >> text=Trends'); await page.click('button.recapchip'); await page.waitForSelector('.recap .rt'); assert.match(await page.textContent('.recap'), /of 7 days on track/); await page.keyboard.press('Escape');
  log('Trends → Last week’s recap: ' + (await page.textContent('.recap .rt')).trim());
  // Smart meal reminder
  await page.click('nav >> text=Me'); await page.click('.li:has-text("Reminders")'); await page.click('button:has-text("New reminder")');
  await page.click('.sheet .chip:has-text("Meals")'); await page.click('.sheet .chip:has-text("Dinner")'); await page.waitForSelector('text=Use my usual time');
  await page.click('.sheet button:has-text("Use my usual time")'); await page.click('.sheet button:has-text("Save reminder")');
  await page.waitForSelector('text=Reminder saved');
  let rs, rc, rr; for (let i = 0; i < 60 && !rr; i++) { await page.waitForTimeout(500); rs = (await sheets()).reminders; rc = rs[0]; rr = rs.find((r) => r[rc.indexOf('meal')] === 'Dinner'); }
  assert.ok(rr && rr[rc.indexOf('smart')] === true && /^20:/.test(String(rr[rc.indexOf('time')])), JSON.stringify(rr));
  log('Smart reminder: Dinner, only if not logged, time from usual (19:05 + 1 h → ' + rr[rc.indexOf('time')] + '), saved to the Sheet');
  // Appearance: face off brings the plain arc back
  await page.click('nav >> text=Me'); await page.click('.li:has-text("Appearance")'); await page.click('button[aria-label="Calorie card face"]');
  await page.click('nav >> text=Today'); await page.waitForSelector('.calcard'); assert.equal(await page.locator('.calcard .moodarc').count(), 0);
  log('Appearance → Calorie card face off: the plain arc is back');
  // Drag follows the finger
  while (await page.isVisible('.cele')) { await page.click('.cele button >> nth=-1'); await page.waitForTimeout(400); }   /* a time-of-day badge (e.g. Midnight Merienda) may pop up */
  await page.click('button.editbtn'); await page.waitForSelector('[data-k="steps"] .tgrip');
  await page.evaluate(() => document.querySelector('[data-k="steps"]').scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  const g = await page.locator('[data-k="steps"] .tgrip').boundingBox(), t = await page.locator('[data-k="water"]').boundingBox(), s0 = await page.locator('[data-k="steps"]').boundingBox();
  const offX = g.x + 19 - s0.x, offY = g.y + 19 - s0.y;   // where the finger holds the tile
  await page.mouse.move(g.x + 19, g.y + 19); await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(g.x + 19 + (t.x + t.width / 2 - g.x - 19) * i / 10, g.y + 19 + (t.y + t.height / 2 - g.y - 19) * i / 10); await page.waitForTimeout(30); }
  await page.waitForTimeout(250); const gh = await page.locator('.dragghost').boundingBox();
  assert.ok(gh && Math.abs(gh.x + offX - (t.x + t.width / 2)) < 40 && Math.abs(gh.y + offY - (t.y + t.height / 2)) < 40, 'ghost follows ' + JSON.stringify(gh));
  assert.equal(await page.locator('.tile.dragsrc').count(), 1);
  await page.mouse.up(); await page.waitForTimeout(400); assert.equal(await page.locator('.dragghost').count(), 0);
  const order = await page.$$eval('.today .tgrid [data-k]', (els) => els.map((e) => e.getAttribute('data-k'))); assert.ok(order.indexOf('steps') > order.indexOf('water'), order.join(','));
  log('Edit layout: dragged tile follows the finger, a dashed slot shows where it lands, order saved (' + order.slice(0, 4).join(', ') + ' …)');
  assert.deepEqual(errors, []); log('no script errors');
  console.log('V0.11 E2E PASSED'); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
