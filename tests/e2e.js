// End-to-end test in real headless Chrome against the real backend code (dev-server.js must be running).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const assert = require('assert');
const APP = 'http://localhost:8080/', API = 'http://localhost:8081/';
const shots = '/tmp/shots'; require('fs').mkdirSync(shots, { recursive: true });
const sheets = async () => (await fetch(API + '__sheets')).json();
const code = async () => (await (await fetch(API + '__setupcode')).json()).code;
let step = 0; const log = (m) => console.log(String(++step).padStart(2, '0'), m);

async function newUser(browser, name, pin, mobile = true, init = null) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {});
  await ctx.addInitScript(() => { window.__noTour = true; window.__noCelebrate = true; });   // v0.10.3: the first-run tour would cover the screens under test
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => { if (process.env.TRACE && r.url().startsWith(API)) { const b = r.postData() || ''; const m = b.match(/"action":"(\w+)"/); const t = b.match(/"changes":\{(.{0,80})/); console.log('   ->', m && m[1], t ? t[1] : ''); } }); page.on('response', async (r) => { if (r.url().startsWith(API)) { try { const t = await r.text(); if (/"ok":false|"rejected":\[\{/.test(t)) console.log('   backend said:', t.slice(0, 300)); } catch (e) {} } }); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (process.env.TRACE) { await page.addInitScript(() => { window.__SYNC_DEBUG = 1; }); page.on('console', (m) => { if (m.text().startsWith('[sync]')) console.log('   ' + m.text()); }); }
  if (init) await page.addInitScript(init);
  await page.goto(APP);
  await page.fill('#apiurl', API); await page.click('button:has-text("Connect")');
  await page.waitForSelector('text=/Create a profile|New profile/');
  if (await page.isVisible('button:has-text("New profile")')) await page.click('button:has-text("New profile")');
  await page.waitForSelector('text=Create a profile');
  await page.fill('#name', name); await page.fill('#newpin', pin); await page.fill('#newpin2', pin); await page.fill('#code', await code());
  await page.click('button:has-text("Create profile")');
  await page.waitForSelector('h1:has-text("Hi,")');
  return { ctx, page, errors };
}
const synced = async (page) => { await page.waitForFunction(() => { const i = window.__syncInternals(); return !i.timer && !i.running && i.state.status === 'idle' && i.state.pending === 0; }, null, { timeout: 20000, polling: 250 }); };

(async () => {
  const browser = await chromium.launch();
  const { ctx, page, errors } = await newUser(browser, 'Alex', '1234'); global.__page = page;
  log('created profile Alex and landed on Today');
  await page.screenshot({ path: shots + '/01-home-empty.png' });

  await page.click('nav >> text=Me'); await page.click('button:has-text("Edit")');
  await page.fill('#dob', '1992-03-12'); await page.click('button.seg:has-text("Male")'); await page.fill('#height', '172');
  await page.click('main button.btn:has-text("Save")'); await page.waitForSelector('text=34 yrs');
  log('profile details saved (age computed as 34)');

  await page.click('nav >> text=Trends'); await page.click('.metg button:has-text("Weight")'); await page.click('main button:has-text("Weight details")'); await page.click('button:has-text("Record weight")'); await page.waitForTimeout(700);
  assert.ok(await page.evaluate(() => { const sc = document.querySelector('.scrim'), b = sc.querySelector('.sheet button.btn'); const r = b.getBoundingClientRect(); return sc.parentElement === document.body && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), 'sheet Save button must sit above the menu');
  await page.fill('#weight-value', '78.5'); await page.click('.sheet button:has-text("Save")');
  await page.waitForSelector('.huge:has-text("78.5")');
  log('weight 78.5 kg recorded'); if (process.env.TRACE) { await page.waitForTimeout(3000); console.log('   sync state:', await page.getAttribute('header button[title]', 'title')); }

  await page.click('nav >> text=Log'); await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.sbar'); await page.click('button:has-text("New food")');
  await page.fill('#food-name', 'Low-calorie beef patty'); await page.fill('#food-ref', '150'); await page.fill('#food-kcal', '215'); await page.fill('#food-p', '30'); await page.fill('#food-c', '0'); await page.fill('#food-f', '10.5');
  await page.locator('label:has-text("1 piece =") input').fill('150');
  await page.click('button:has-text("Save food")');
  await page.waitForTimeout(400); await page.click('main >> text=Low-calorie beef patty');
  await page.fill('input[aria-label="Exact amount"]', '100');
  const formula = await page.textContent('text=/÷ 150 × 215/');
  assert.match(formula, /100 ÷ 150 × 215 = 143\.3 kcal/); 
  await page.click('button.chip:has-text("Dinner")');
  await page.screenshot({ path: shots + '/02-add-food.png' });
  await page.click('button.btn:has-text("Add to Dinner")');
  await page.waitForSelector('text=Fib ?');
  const diaryText = await page.textContent('main');
  assert.ok(/143/.test(diaryText) && /Some totals are partial/.test(diaryText));
  log('food created, 100 g of 150 g/215 kcal logged as 143 kcal; missing fiber flagged, not zero');
  await page.screenshot({ path: shots + '/03-diary.png' });

  // Recipe from ingredients with cooked-weight denominator
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.sbar'); await page.click('button.chip:has-text("Ingredients")');
  for (const [n, k, p, c, f, fib, tbsp] of [['Chicken breast raw', 120, 22.5, 0, 2.6, 0, ''], ['Cooking oil', 884, 0, 0, 100, 0, '13.6']]) {
    await page.click('button:has-text("New food")'); await page.fill('#food-name', n); await page.fill('#food-ref', '100'); await page.fill('#food-kcal', String(k)); await page.fill('#food-p', String(p)); await page.fill('#food-c', String(c)); await page.fill('#food-f', String(f)); await page.fill('#food-fib', String(fib));
    if (tbsp) await page.locator('label:has-text("1 tbsp =") input').fill(tbsp);
    await page.click('button:has-text("Save food")');
  }
  await page.click('button:has-text("New recipe")'); await page.fill('#recipe-name', 'Pan-seared chicken');
  await page.click('button:has-text("Add ingredient")'); await page.click('.sheet button:has-text("Chicken breast raw")');
  await page.fill('input[aria-label="Amount of Chicken breast raw"]', '3000');
  await page.click('button:has-text("Add ingredient")'); await page.click('.sheet button:has-text("Cooking oil")');
  await page.selectOption('select[aria-label="Unit"] >> nth=1', 'tbsp'); await page.fill('input[aria-label="Amount of Cooking oil"]', '2');
  await page.fill('#recipe-cooked', '2250');
  const recTxt = await page.textContent('main');
  const expect100 = ((3000 * 1.2 + 27.2 * 8.84) / 2250 * 100).toFixed(1);
  assert.ok(recTxt.includes(expect100 + ' kcal'), 'recipe per-100 ' + expect100);
  await page.screenshot({ path: shots + '/04-recipe.png', fullPage: true });
  await page.click('button:has-text("Save to Prepared Food Library")');
  await page.click('button.chip:has-text("Recipes")'); await page.waitForSelector('text=Pan-seared chicken');
  log('recipe: 3,000 g chicken + 2 tbsp oil (27.2 g), 2,250 g cooked → ' + expect100 + ' kcal per 100 g, saved to library');

  // Targets: recommendations
  await page.click('nav >> text=Me'); await page.click('main button:has-text("Targets & calculator")');
  await page.waitForSelector('text=Recommendations are based on');
  await page.screenshot({ path: shots + '/05-targets.png', fullPage: true });
  await page.click('button:has-text("Use all recommended")');
  await page.waitForSelector('text=Recommended >> nth=0');
  const bmr = 10 * 78.5 + 6.25 * 172 - 5 * 34 + 5, kcal = Math.round((bmr * 1.375 - 500) / 10) * 10;
  await page.click('nav >> text=Today');
  await page.waitForSelector(`text=${kcal.toLocaleString('en-US')}`);
  log('recommended targets applied; budget = ' + kcal + ' kcal (Mifflin-St Jeor × 1.375 − 500)');
  await page.click('nav >> text=Trends'); await page.waitForSelector('#tg-avg');
  assert.equal(await page.textContent('#tg-avg'), Number(kcal).toLocaleString('en-US') + ' kcal');
  log('Trends overview uses the targets you set for the whole range (not the app defaults)');
  await page.click('nav >> text=Today');

  await page.click('button[aria-label="Add 250 ml of water"]');
  await page.waitForSelector('.tile[data-k=water] .tv:has-text("0.3")');
  log('water +250 ml from Home'); if (process.env.TRACE) { console.log('   internals', JSON.stringify(await page.evaluate(() => window.__syncInternals()))); console.log('   timers work:', await page.evaluate(() => new Promise((r) => setTimeout(() => r('yes'), 100)))); await page.waitForTimeout(3000); console.log('   internals 3s later', JSON.stringify(await page.evaluate(() => window.__syncInternals()))); }
  await page.screenshot({ path: shots + '/06-home.png', fullPage: true });

  await synced(page);
  let sh = await sheets();
  const col = (t, c) => sh[t][0].indexOf(c);
  assert.ok(sh.diary.some((r) => r[col('diary', 'name')] === 'Low-calorie beef patty' && Math.abs(r[col('diary', 'kcal')] - 143.333) < 0.01));
  assert.ok(sh.weights.some((r) => r[col('weights', 'kg')] === 78.5));
  assert.ok(sh.water.some((r) => r[col('water', 'ml')] === 250));
  assert.ok(sh.targets.some((r) => r[col('targets', 'kcal')] === kcal));
  log('everything synced to the Sheet (diary, weight, water, targets)');

  await page.reload(); await page.waitForSelector('h1:has-text("Hi,")'); await page.waitForSelector(`text=${kcal.toLocaleString('en-US')}`);
  log('reload: still signed in, data persists');

  // Offline: change while offline, then reconnect
  await ctx.setOffline(true);
  await page.click('button[aria-label="Add 250 ml of water"]'); await page.click('button[aria-label="Add 250 ml of water"]');
  await page.waitForSelector('.tile[data-k=water] .tv:has-text("0.8")');
  await page.waitForSelector('button[aria-label*="Offline"]', { timeout: 10000 });
  sh = await sheets(); const before = sh.water.length;
  await ctx.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await synced(page); sh = await sheets();
  assert.equal(sh.water.length, before + 2);
  log('offline: 2 × 250 ml saved on the phone, synced once back online (no duplicates)');

  // Second profile is isolated
  const b = await newUser(browser, 'Sam', '5678');
  await b.page.click('nav >> text=Trends'); await b.page.click('.metg button:has-text("Weight")'); await b.page.click('main button:has-text("Weight details")'); await b.page.waitForSelector('text=No weigh-ins yet.');
  await b.page.click('nav >> text=Log'); const sd = await b.page.textContent('main'); assert.ok(!/beef patty/.test(sd));
  await b.page.click('button[aria-label="Log food or a measurement"]'); await b.page.click('.sheet button.sbar');
  await b.page.waitForSelector('text=Low-calorie beef patty');                   // the food library is shared
  await b.page.click('button.chip:has-text("Favorites")'); await b.page.waitForSelector('text=No favorites yet');   // favourites are not
  log('second profile Sam: sees the shared food library, but none of Alex\'s weight, diary or favourites');

  // Online food search (Open Food Facts answered by a stand-in here; USDA has no key on the test backend)
  await b.page.route('https://search.openfoodfacts.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ hits: [
    { code: '4800016644504', product_name: 'SkyFlakes Crackers', brands: 'M.Y. San', serving_quantity: 25, serving_size: '25 g', nutriments: { 'energy-kcal_100g': 452, proteins_100g: 10, carbohydrates_100g: 68, fat_100g: 16, sodium_100g: 0.72 } }] }) }));
  await b.page.click('button.chip:has-text("Prepared")');
  await b.page.fill('input[aria-label="Search foods"]', 'skyflakes'); await b.page.click('#online-search');
  await b.page.waitForSelector('text=SkyFlakes Crackers'); await b.page.waitForSelector('text=/USDA search isn.t switched on yet/');
  await b.page.screenshot({ path: shots + '/14-online.png' });
  await b.page.click('button.li:has-text("SkyFlakes Crackers")'); await b.page.waitForSelector('.sheet >> text=Per 100 g');
  await b.page.screenshot({ path: shots + '/15-online-preview.png' });
  await b.page.click('.sheet button:has-text("Add to library and log")'); await b.page.waitForSelector('h1:has-text("Add food")');
  await synced(b.page); sh = await sheets();
  const sf = sh.foods.find((r) => r[col('foods', 'barcode')] === 'off:4800016644504');
  assert.ok(sf && sf[col('foods', 'kcal')] === 452 && sf[col('foods', 'sodium')] === 720 && sf[col('foods', 'custom_g')] === 25 && sf[col('foods', 'origin')] === 'off');
  log('online search: Open Food Facts result previewed per 100 g and added to the shared library; USDA shows the "needs a free key" note');

  // Units
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Units")');
  await page.click('button.seg:has-text("lb")'); await page.click('button.seg:has-text("kJ")');
  await page.click('nav >> text=Trends'); await page.click('.metg button:has-text("Weight")'); await page.click('main button:has-text("Weight details")'); await page.waitForSelector('.huge:has-text("173.1")');
  await page.click('nav >> text=Today'); await page.waitForSelector(`text=${Math.round(kcal * 4.184).toLocaleString('en-US')}`);
  log('units: 78.5 kg shows as 173.1 lb; budget shows in kJ');
  await page.screenshot({ path: shots + '/07-home-kj.png' });

  // Nutrition label: values per serving, 1.5 servings eaten, saved to foods
  await page.click('nav >> text=Log'); await page.click('button[aria-label="Log food or a measurement"]');
  await page.click('.sheet button.way:has-text("Label")');
  await page.fill('#lb-name', 'Crackers'); await page.fill('#lb-brand', 'Rebisco'); await page.fill('#lb-serving', '32'); await page.fill('#lb-perpack', '10');
  await page.click('button.seg:has-text("kcal")').catch(() => {});
  await page.fill('#lb-kcal', String(Math.round(150 * 4.184)));   // units are kJ at this point in the test
  await page.fill('input[aria-label="Protein in g"]', '3'); await page.fill('input[aria-label="Carbohydrates in g"]', '20'); await page.fill('input[aria-label="Total fat in g"]', '6.5');
  await page.fill('input[aria-label="Saturated fat in g"]', '3'); await page.fill('input[aria-label="Sodium in mg"]', '170');
  await page.fill('#lb-amt', '1.5'); await page.waitForSelector('text== 48 g');
  await page.click('button.mini:has-text("Snacks")');
  await page.screenshot({ path: shots + '/12-label.png', fullPage: true });
  await page.click('#lb-log'); await page.waitForSelector('main >> text=Rebisco Crackers');
  await synced(page); sh = await sheets();
  const dl = sh.diary.find((r) => r[col('diary', 'name')] === 'Rebisco Crackers'), fl = sh.foods.find((r) => r[col('foods', 'name')] === 'Rebisco Crackers');
  assert.ok(Math.abs(dl[col('diary', 'kcal')] - 225) < 0.2, 'label kcal ' + dl[col('diary', 'kcal')]); assert.equal(dl[col('diary', 'meal')], 'Snacks'); assert.equal(dl[col('diary', 'grams')], 48);
  assert.ok(Math.abs(fl[col('foods', 'satfat')] - 9.375) < 0.01 && fl[col('foods', 'custom_g')] === 32 && fl[col('foods', 'origin')] === 'label');
  assert.equal(dl[col('diary', 'fib')], '');
  log('nutrition label: 150 kcal per 32 g serving × 1.5 = 225 kcal logged to Snacks; food saved per 100 g (sat fat 9.375 g); blank fiber stays unknown');

  // Quick add
  await page.click('button[aria-label="Log food or a measurement"]'); await page.click('.sheet button.way:has-text("Quick")');
  await page.fill('#qa-name', 'Merienda'); await page.fill('#qa-kcal', '1000'); await page.click('button.btn:has-text("Log to")');
  await page.waitForSelector('main >> text=Merienda');
  log('quick add: energy-only entry logged without a food item');

  // Period picker: pick 7 days, step back one window
  await page.click('nav >> text=Trends'); await page.click('button.pm');
  await page.click('.sheet button.pc:has-text("7 days")'); await page.click('.sheet button.btn:has-text("Apply")');
  const l1 = await page.textContent('button.pm b'); await page.click('button[aria-label="Previous period"]'); const l2 = await page.textContent('button.pm b');
  assert.notEqual(l1, l2); assert.ok(await page.isDisabled('button[aria-label="Previous period"]') === false);
  await page.click('button[aria-label="Next period"]'); assert.equal(await page.textContent('button.pm b'), l1); assert.ok(await page.isDisabled('button[aria-label="Next period"]'));
  log('period picker: 7 days "' + l1 + '" → previous "' + l2 + '" → back; next is disabled at today');
  await page.screenshot({ path: shots + '/13-trends.png', fullPage: true });

  // Profile picture: upload a photo (resized on the phone), then a gradient style
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Profile picture")');
  await page.setInputFiles('#avatar-file', shots + '/01-home-empty.png');
  await page.waitForSelector('header .avt img, main .avt img');
  await synced(page); sh = await sheets();
  const av = sh.profiles.find((r) => r[col('profiles', 'name')] === 'Alex')[col('profiles', 'avatar')];
  assert.ok(av.startsWith('photo:data:image/jpeg;base64,') && av.length < 45000, 'avatar len ' + av.length);
  log('profile photo resized on the phone to ' + Math.round(av.length / 1024) + ' KB and synced');
  await page.click('button[aria-label="heart on berry"]'); await page.waitForFunction(() => !document.querySelector('main .avt img'));
  await page.click('button.seg:has-text("Dark")'); await page.click('button[aria-label="Lagoon theme"]');
  await page.waitForFunction(() => document.body.className === 't-dark g-lagoon', null, { timeout: 5000 });
  await page.screenshot({ path: shots + '/08-avatar-dark.png', fullPage: true });
  log('gradient avatar style, dark mode and Lagoon theme applied');

  // Wrong PIN path
  await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Sign out")'); await page.click('button.li:has-text("Alex")'); await page.fill('#pin', '0000'); await page.click('button:has-text("Sign in")');
  await page.waitForSelector('text=Wrong PIN.'); await page.fill('#pin', '1234'); await page.click('button:has-text("Sign in")'); await page.waitForSelector('h1:has-text("Hi,")');
  log('sign out, wrong PIN refused, right PIN signs back in');

  await page.screenshot({ path: shots + '/09-today-dark.png', fullPage: true });
  await page.click('nav >> text=Log'); await page.screenshot({ path: shots + '/09-log-dark.png', fullPage: true });
  await page.click('nav >> text=Trends'); await page.click('.metg button:has-text("Weight")'); await page.click('main button:has-text("Weight details")'); for (const t of ['Weight', 'Body', 'Steps', 'Sleep']) { await page.click('button[role=tab]:has-text("' + t + '")'); await page.waitForTimeout(200); await page.screenshot({ path: shots + '/10-' + t.toLowerCase() + '.png', fullPage: true }); }

  // Phase 5: the Android app reading Health Connect (Garmin). A stand-in for the native Health plugin answers
  // like Health Connect would; everything after it (grouping, choosing Garmin, saving, syncing) is the real code.
  const fakeHealthConnect = () => {
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const D = (daysAgo, h = 0, m = 0) => new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() - daysAgo, h, m).toISOString();
    const calls = (window.__hcCalls = []);
    const Health = {
      isAvailable: async () => ({ available: true, platform: 'android' }),
      requestAuthorization: async (o) => { calls.push(['auth', o.read.join(',')]); return { readAuthorized: o.read, readDenied: [], writeAuthorized: [], writeDenied: [] }; },
      queryAggregated: async (o) => {
        calls.push(['agg', o.dataType, o.bucket]);
        const n = Math.round((Date.now() - Date.parse(o.startDate)) / 864e5);
        const per = { steps: (i) => (i === 0 ? 7842 : 6000 + i * 100), distance: (i) => (i === 0 ? 5630.4 : 4000), calories: (i) => (i === 0 ? 412.6 : 300) }[o.dataType];
        if (!per) throw new Error('unsupported ' + o.dataType);
        const out = []; for (let i = n; i >= 0; i--) out.push({ startDate: D(i), endDate: D(i - 1), value: per(i), values: { sum: per(i) }, unit: 'count' });
        return { samples: out };
      },
      readSamples: async (o) => {
        calls.push(['read', o.dataType]);
        // v0.10 stress score: all-day heart rate (every 5 min, higher in working hours), resting heart rate, a lunchtime walk
        const a = Date.parse(o.startDate), b = Math.min(Date.parse(o.endDate), Date.now());
        if (o.dataType === 'heartRate') { const out = []; for (let t = a; t < b; t += 300000) { const h = new Date(t).getHours(); out.push({ startDate: new Date(t).toISOString(), endDate: new Date(t).toISOString(), value: h < 6 ? 52 : h === 12 ? 105 : h >= 9 && h < 17 ? 74 : 62, unit: 'bpm' }); } return { samples: out }; }
        if (o.dataType === 'restingHeartRate') return { samples: [{ startDate: new Date(a).toISOString(), endDate: new Date(a).toISOString(), value: 58, unit: 'bpm' }] };
        if (o.dataType === 'steps') { const w = a + 12.1 * 3600e3; return { samples: w < b ? [{ startDate: new Date(w).toISOString(), endDate: new Date(w + 1800e3).toISOString(), value: 3000, unit: 'count' }] : [] }; }
        return { samples: [
          { dataType: 'sleep', value: 430, unit: 'minute', sourceId: 'com.garmin.android.apps.connectmobile', sourceName: 'Garmin Connect', startDate: D(1, 23, 10), endDate: D(0, 6, 20), hasStageData: true, stages: [
            { startDate: D(1, 23, 10), endDate: D(0, 1, 0), stage: 'light' }, { startDate: D(0, 1, 0), endDate: D(0, 2, 30), stage: 'deep' },
            { startDate: D(0, 2, 30), endDate: D(0, 4, 0), stage: 'rem' }, { startDate: D(0, 4, 0), endDate: D(0, 4, 10), stage: 'awake' }, { startDate: D(0, 4, 10), endDate: D(0, 6, 20), stage: 'light' }] },
          { dataType: 'sleep', value: 500, unit: 'minute', sourceId: 'com.sec.android.app.shealth', sourceName: 'Samsung Health', startDate: D(1, 22, 40), endDate: D(0, 7, 0), sleepState: 'asleep' },
        ] };
      },
      openHealthConnectSettings: async () => { calls.push(['settings']); },
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: (n) => (n === 'Health' ? Health : null) };
  };
  const gi = await newUser(browser, 'Gina', '2468', true, fakeHealthConnect);
  await gi.page.click('nav >> text=Trends'); await gi.page.click('.metg button:has-text("Steps")'); await gi.page.click('main button:has-text("Steps details")');
  await gi.page.waitForSelector('text=Connect Health Connect');
  await gi.page.click('.quick button:has-text("Connect")');
  await gi.page.waitForSelector('text=/Synced 30 days of activity, 1 night of sleep/');
  await synced(gi.page); sh = await sheets();
  const gid = sh.profiles.find((r) => r[col('profiles', 'name')] === 'Gina')[col('profiles', 'id')];
  const gAct = sh.activity_daily.filter((r) => r[col('activity_daily', 'profile_id')] === gid), gSlp = sh.sleep_daily.filter((r) => r[col('sleep_daily', 'profile_id')] === gid);
  assert.equal(gAct.length, 30);
  const todayRow = gAct.find((r) => r[col('activity_daily', 'steps')] === 7842);
  assert.ok(todayRow && todayRow[col('activity_daily', 'distance_m')] === 5630 && todayRow[col('activity_daily', 'active_kcal')] === 413 && todayRow[col('activity_daily', 'source')] === 'health_connect');
  assert.equal(gSlp.length, 1);
  const n = gSlp[0];
  assert.deepEqual([n[col('sleep_daily', 'source')], n[col('sleep_daily', 'asleep_min')], n[col('sleep_daily', 'deep_min')], n[col('sleep_daily', 'rem_min')], n[col('sleep_daily', 'awake_min')]], ['garmin', 420, 90, 90, 10]);
  log('Android/Garmin (stand-in plugin): 30 days of steps saved, today 7,842 steps; last night 7 h 00 m from Garmin with stages (Samsung\'s overlapping record not added)');
  const gStr = sh.stress_daily.filter((r) => r[col('stress_daily', 'profile_id')] === gid), scored = gStr.filter((r) => r[col('stress_daily', 'score')] !== '');
  assert.ok(gStr.length >= 29 && scored.length >= 20, 'stress rows ' + gStr.length + ', scored ' + scored.length);
  assert.ok(scored.every((r) => String(r[col('stress_daily', 'blocks')]).length === 96 && r[col('stress_daily', 'base_rhr')] === 58));
  assert.ok((await gi.page.evaluate(() => window.__hcCalls.filter((c) => c[0] === 'auth')[0][1])).includes('heartRate'));
  log('stress score: heart rate read per day, ' + scored.length + ' scored days synced (first 7 days build the baseline); resting heart rate 58 used as usual');
  // Opening Today shows it; syncing again changes nothing (stable row ids)
  await gi.page.click('nav >> text=Today'); await gi.page.waitForSelector('.tile[data-k=steps] .tv:has-text("7,842")'); await gi.page.waitForSelector('.tile[data-k=sleep] .tv:has-text("7 h 00 m")');
  await gi.page.screenshot({ path: shots + '/16-garmin-today.png' });
  await gi.page.click('nav >> text=Me'); await gi.page.click('.megr button:has-text("Watch & health")');
  await gi.page.click('main button.btn:has-text("Sync now")'); await gi.page.waitForSelector('text=/Read \\d+ days: activity on/');
  await gi.page.screenshot({ path: shots + '/17-health-settings.png' });
  await synced(gi.page); sh = await sheets();
  assert.equal(sh.activity_daily.filter((r) => r[col('activity_daily', 'profile_id')] === gid).length, 30);
  assert.equal(sh.sleep_daily.filter((r) => r[col('sleep_daily', 'profile_id')] === gid).length, 1);
  await gi.page.click('.li:has-text("Garmin")'); await gi.page.click('.sheet button:has-text("Open Health Connect settings")');
  assert.ok((await gi.page.evaluate(() => window.__hcCalls)).some((c) => c[0] === 'settings'));
  log('second sync adds no duplicate days; "Open Health Connect settings" calls the plugin');
  // Gina's watch data is private to Gina
  await b.page.reload(); await synced(b.page);
  await b.page.click('nav >> text=Trends'); await b.page.click('.metg button:has-text("Steps")'); await b.page.click('main button:has-text("Steps details")');
  assert.ok(!/7,842/.test(await b.page.textContent('main')));
  log('another profile does not see Gina\'s steps');

  const allErr = errors.concat(b.errors, gi.errors).filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::/.test(e));
  assert.deepEqual(allErr, []);
  log('no script errors in either browser');
  await browser.close(); console.log('E2E PASSED');
})().catch(async (e) => { try { await global.__page.screenshot({ path: shots + '/FAIL.png' }); } catch (x) {} console.error('E2E FAILED:', e.message); process.exit(1); });
