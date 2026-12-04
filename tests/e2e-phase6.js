// Phase 6 end-to-end: barcode scanning through a fake camera, label entry with a barcode, photo estimates,
// reminders → calendar file, and the Android app's on-phone alarms. Needs dev-server.js running and
// /tmp/barcode.y4m (node tests/make-barcode-video.mjs 4800016644504 /tmp/barcode.y4m).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const assert = require('assert'), fs = require('fs');
const APP = 'http://localhost:8080/', API = 'http://localhost:8081/', shots = '/tmp/shots';
const sheets = async () => (await fetch(API + '__sheets')).json();
const setupCode = async () => (await (await fetch(API + '__setupcode')).json()).code;
let step = 0; const log = (m) => console.log(String(++step).padStart(2, '0'), m);
const col = (sh, t, c) => sh[t][0].indexOf(c);
const synced = async (page) => page.waitForFunction(() => { const i = window.__syncInternals(); return !i.timer && !i.running && i.state.status === 'idle' && i.state.pending === 0; }, null, { timeout: 20000, polling: 100 });
async function newUser(browser, name, init = null, perms = []) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: perms, acceptDownloads: true });
  await ctx.addInitScript(() => { window.__noTour = true; window.__noCelebrate = true; });   // v0.10.3: the first-run tour would cover the screens under test
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (init) await page.addInitScript(init);
  await page.goto(APP); await page.fill('#apiurl', API); await page.click('button:has-text("Connect")');
  await page.waitForSelector('text=/Create a profile|New profile/'); if (await page.isVisible('button:has-text("New profile")')) await page.click('button:has-text("New profile")');
  await page.fill('#name', name); await page.fill('#newpin', '1357'); await page.fill('#newpin2', '1357'); await page.fill('#code', await setupCode());
  await page.click('button:has-text("Create profile")'); await page.waitForSelector('h1:has-text("Hi,")');
  return { ctx, page, errors };
}
const SKY = { code: '4800016644504', product_name: 'SkyFlakes Crackers', brands: 'M.Y. San', serving_quantity: 25, serving_size: '25 g', nutriments: { 'energy-kcal_100g': 452, proteins_100g: 10, carbohydrates_100g: 68, fat_100g: 16, sodium_100g: 0.72 } };
async function offStub(page) {
  await page.route('https://world.openfoodfacts.org/api/v2/product/**', (r) => {
    const hit = r.request().url().includes('/4800016644504.json');
    r.fulfill({ status: hit ? 200 : 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(hit ? { status: 1, product: SKY } : { status: 0 }) });
  });
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/tmp/barcode.y4m'] });
  const errs = [];
  // ---- A. scanning with the camera ----
  const { page, errors } = await newUser(browser, 'Pia', null, ['camera']); errs.push(errors); global.__p = page;
  await offStub(page);
  await page.click('nav >> text=Log'); await page.click('button[aria-label="Log food or a measurement"]');
  await page.click('.sheet button.way:has-text("Scan")');
  await page.waitForSelector('text=SkyFlakes Crackers', { timeout: 20000 });
  assert.equal(await page.textContent('.card .num.b'), '4800016644504');
  await page.screenshot({ path: shots + '/18-scan.png' });
  log('camera scan: barcode 4800016644504 read from the live video (own decoder; no BarcodeDetector here) and found on Open Food Facts');
  await page.click('button:has-text("Add to library and log")'); await page.waitForSelector('h1:has-text("Add food")');
  await page.click('main button.btn:has-text("Add to")'); await page.waitForSelector('main >> text=M.Y. San SkyFlakes Crackers');
  await synced(page); let sh = await sheets();
  const sky = sh.foods.find((r) => r[col(sh, 'foods', 'barcode')] === 'off:4800016644504');
  assert.ok(sky && sky[col(sh, 'foods', 'kcal')] === 452 && sky[col(sh, 'foods', 'origin')] === 'off');
  log('scanned food added to the shared library (barcode kept) and logged');
  // scanning it again goes straight to the library food
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.way:has-text("Scan")');
  await page.waitForSelector('h1:has-text("Add food")', { timeout: 20000 }); await page.waitForSelector('text=SkyFlakes');
  log('second scan of the same pack opens it from the library (no lookup)');

  // ---- B. unknown barcode → nutrition label → next time it's found ----
  await page.click('nav >> text=Today'); await page.waitForTimeout(600);
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.way:has-text("Scan")');
  await page.fill('#bc-typed', '4806502181201'); await page.click('button:has-text("Look it up")');
  await page.waitForSelector('text=Not on Open Food Facts yet');
  await page.click('button:has-text("Enter from the nutrition label")');
  await page.waitForSelector('text=/Barcode 4806502181201 will be saved/');
  await page.fill('#lb-name', 'Pandesal'); await page.fill('#lb-serving', '30'); await page.fill('#lb-kcal', '90'); await page.fill('input[aria-label="Protein in g"]', '2.5');
  await page.click('#lb-log'); await page.waitForSelector('main >> text=Pandesal');
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.way:has-text("Scan")');
  await page.fill('#bc-typed', '4806502181201'); await page.click('button:has-text("Look it up")');
  await page.waitForSelector('h1:has-text("Add food")'); await page.waitForSelector('text=Pandesal');
  await page.fill('#bc-typed', '').catch(() => {});
  log('unknown barcode → entered from the label once → the next scan finds "Pandesal" in the shared library');
  await page.click('nav >> text=Today'); await page.waitForTimeout(600);

  // ---- C. photo estimate (the Apps Script reply is stood in for; its checks are in backend.test.js) ----
  await page.route(API + '**', async (r) => {
    const b = r.request().postData() || '';
    if (b.includes('"action":"photoEstimate"')) {
      const body = JSON.parse(b); assert.ok(body.image.length > 1000 && !body.image.startsWith('data:'));
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, model: 'gemini-3.5-flash', notes: 'Sauce guessed', items: [
        { name: 'Chicken adobo', grams: 180, kcal: 390, p: 32, c: 6, f: 26, fib: null, confidence: 'medium' }, { name: 'SkyFlakes crackers', grams: 50, kcal: 999, p: 1, c: 1, f: 1, fib: 1, confidence: 'low' }] }) });
    }
    return r.continue();
  });
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.way:has-text("Snap")');
  await page.waitForSelector('text=Before you use photo estimates'); await page.click('button:has-text("I understand")');
  await page.setInputFiles('#photo-file', shots + '/18-scan.png');
  await page.waitForSelector('#photo-send'); await page.click('#photo-send');
  await page.waitForSelector('text=Chicken adobo');
  assert.ok(await page.isChecked('text=Use values from your library: M.Y. San SkyFlakes Crackers >> input').catch(() => false) || await page.isVisible('text=/Use values from your library/'));
  await page.fill('input[aria-label="Grams of Chicken adobo"]', '90');
  await page.screenshot({ path: shots + '/19-photo.png', fullPage: true });
  await page.click('#photo-log'); await page.waitForSelector('h1:has-text("Food log")'); await page.waitForSelector('main >> text=Chicken adobo');
  await synced(page); sh = await sheets();
  const ai = sh.diary.filter((r) => r[col(sh, 'diary', 'origin')] === 'ai');
  const ad = ai.find((r) => r[col(sh, 'diary', 'name')] === 'Chicken adobo'), sf = ai.find((r) => /SkyFlakes/.test(r[col(sh, 'diary', 'name')]));
  assert.equal(ad[col(sh, 'diary', 'kcal')], 195); assert.equal(ad[col(sh, 'diary', 'grams')], 90); assert.equal(ad[col(sh, 'diary', 'fib')], '');
  assert.equal(sf[col(sh, 'diary', 'kcal')], 226); assert.ok(sf[col(sh, 'diary', 'food_id')]);
  log('photo estimate: consent first, then 2 items; adobo halved to 90 g = 195 kcal; crackers matched to the library (226 kcal, not Gemini\'s 999); saved as "AI estimate"');

  // ---- D. reminders → calendar file; push needs setup ----
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Reminders")');
  await page.waitForSelector('text=Phone notifications need a one-time setup');
  await page.click('button:has-text("New reminder")'); await page.fill('#rem-title', 'Vitamin D'); await page.click('.sheet button:has-text("Save reminder")');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ics')]);
  const ics = fs.readFileSync(await dl.path(), 'utf8');
  assert.match(ics, /SUMMARY:Vitamin D/); assert.match(ics, /RRULE:FREQ=DAILY/); assert.match(ics, /BEGIN:VALARM/);
  log('reminder → calendar file downloaded with a daily alert');
  await fetch(API + '__prop?k=VAPID_PUBLIC&v=BPUBLIC'); await page.reload(); await page.waitForSelector('h1:has-text("Hi,")');
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Reminders")'); await page.waitForSelector('#push-on');
  log('once keys are in Apps Script, the web app offers "Turn on notifications"');
  await page.screenshot({ path: shots + '/20-reminders.png', fullPage: true });

  // ---- E. Android app: alarms on the phone (stand-in for the Local Notifications plugin) ----
  const fakeAndroid = () => {
    const sched = (window.__alarms = { list: [], perm: 'prompt' });
    const LN = {
      checkPermissions: async () => ({ display: sched.perm }), requestPermissions: async () => { sched.perm = 'granted'; return { display: 'granted' }; },
      getPending: async () => ({ notifications: sched.list.map((n) => ({ id: n.id })) }), cancel: async (o) => { const ids = o.notifications.map((n) => n.id); sched.list = sched.list.filter((n) => !ids.includes(n.id)); },
      schedule: async (o) => { sched.list.push(...o.notifications); return { notifications: o.notifications.map((n) => ({ id: n.id })) }; },
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: (n) => (n === 'LocalNotifications' ? LN : null) };
  };
  const an = await newUser(browser, 'Andi', fakeAndroid); errs.push(an.errors);
  await an.page.click('nav >> text=Me'); await an.page.click('.megr button:has-text("Reminders")');
  await an.page.click('button:has-text("New reminder")'); await an.page.fill('#rem-title', 'Blood pressure tablet');
  await an.page.fill('.sheet input[type=time]', '07:30'); for (const d of [5, 6]) await an.page.click('.sheet .row.between button.chip >> nth=' + d);
  await an.page.click('.sheet button:has-text("Save reminder")');
  await an.page.click('button:has-text("Turn on alerts on this phone")'); await an.page.waitForSelector('text=5 alarms set on this phone');
  let alarms = await an.page.evaluate(() => window.__alarms.list);
  assert.equal(alarms.length, 5); assert.deepEqual(alarms[0].schedule.on, { weekday: 2, hour: 7, minute: 30 }); assert.equal(alarms[0].title, 'Blood pressure tablet');
  await an.page.click('button[aria-label="Blood pressure tablet"]');
  await an.page.waitForFunction(() => window.__alarms.list.length === 0);
  log('Android app: weekday reminder → 5 alarms on the phone (Mon 07:30 = Android weekday 2); switching it off removes them');

  assert.deepEqual(errs.flat(), []); log('no script errors');
  await browser.close(); console.log('PHASE 6 E2E PASSED');
})().catch(async (e) => { try { await global.__p.screenshot({ path: shots + '/FAIL6.png' }); } catch (x) {} console.error('PHASE 6 E2E FAILED:', e.message); process.exit(1); });
