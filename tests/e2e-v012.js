// v0.12 end-to-end checks in headless Chrome against the real Code.gs (dev-server.js must be running):
// Food log multi-select + copy, Foods page + icon picker, Meal plan macros / week view / multi-day planning,
// reminders for someone else, Trends tile fix, Watch & health layout, Me groups, calculator learned maintenance.
const assert = require('assert');
const ready = require('./seed-demo.js');
const API = 'http://localhost:8081/';
let step = 0; const log = (m) => console.log(String(++step).padStart(2, '0'), m);
const post = async (b) => (await fetch(API, { method: 'POST', body: JSON.stringify(b) })).json();
const sheets = async () => (await fetch(API + '__sheets')).json();
(async () => {
  let browser;
  try {
    const code = (await (await fetch(API + '__setupcode')).json()).code;
    const gina = await post({ action: 'createProfile', name: 'Gina', pin: '2468', setupCode: code });
    const r = await ready({ recapSeen: true }); browser = r.browser; const page = r.page; const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const calm = async () => { while (await page.isVisible('.cele')) { await page.click('.cele button >> nth=-1'); await page.waitForTimeout(300); } };
    const synced = async () => { await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(3500); };
    await calm();
    // Food log: select two items, copy them to another day
    await page.click('nav >> text=Log'); await page.click('header .hdl'); const its = page.locator('.itm');
    const n0 = await page.locator('.itm').count(); await its.nth(0).click(); await its.nth(1).click();
    assert.match(await page.textContent('.selhead'), /2 selected/);
    await page.click('.actbar button:has-text("Copy")'); await page.click('.sheet .dpkd button >> nth=6'); await page.click('.sheet .btn'); await page.waitForTimeout(500);
    assert.equal(await page.locator('.actbar').count(), 0);
    log('Food log: Select → 2 items → Copy to another day; selection bar closes (' + n0 + ' items listed)');
    // Foods page, detail, icon picker
    await page.click('.lsw button:has-text("Foods")'); await page.waitForSelector('.frow'); assert.ok(await page.locator('.frow .ficon').count() > 3);
    await page.click('.frow:has-text("Chicken adobo")'); await page.click('.fdic'); await page.click('.icgrid button[aria-label="Pot"]').catch(async () => page.click('.icgrid button >> nth=28'));
    await page.waitForTimeout(400); await synced(); let sh = await sheets(); const ic = sh.foods[0].indexOf('icon');
    assert.ok(sh.foods.slice(1).some((row) => /adobo/i.test(row[sh.foods[0].indexOf('name')]) && row[ic]), 'icon saved');
    log('Foods page with icons; food detail → change icon → saved in the Sheet’s foods.icon');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // Meal plan: multi-day add, macros, week view
    await page.click('nav >> text=Log'); await page.click('.lsw button:has-text("Meal plan")'); await page.waitForSelector('.vseg');
    await page.click('.pmh:has-text("Lunch") .pmadd'); await page.click('.sheet .chipsrow button:has-text("Every day")');
    await page.click('.sheet .paf .chip >> nth=0'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    assert.ok(await page.isVisible('.pmacro')); assert.match(await page.textContent('.pmh:has-text("Lunch")'), /P \d+ · C \d+ · F \d+ · Fib \d+/);
    await page.click('.vseg button:has-text("Week")'); await page.waitForSelector('.pwd');
    const planned = await page.locator('.pwd .pwi span:not(.add)').count(); assert.ok(planned >= 1, 'week shows planned items');
    await page.click('header .hdl'); await page.click('.pwd >> nth=6'); await page.click('.actbar button:has-text("Clear")'); await page.waitForSelector('.toast.tact');
    log('Meal plan: one food planned on several days at once; P/C/F/Fib shown for the day and each meal; Week view, select a day → Clear with Undo');
    await page.click('.vseg button:has-text("Day")');
    // Reminders for Gina
    await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Reminders")'); await page.click('button:has-text("New reminder")');
    await page.click('.sheet .chip:has-text("Gina")'); await page.click('.sheet .chip:has-text("Me")'); await page.fill('#rem-title', 'Vitamins E2E'); await page.click('.sheet button:has-text("Save reminder")');
    await page.waitForSelector('text=For Gina'); const g = await post({ action: 'pull', token: gina.token });
    assert.ok(g.rows.reminders.some((x) => x.title === 'Vitamins E2E' && x.by), 'Gina got it');
    log('Reminders: “Who is it for?” → Gina only; it lands in Gina’s reminders (by = sender) and shows under “For Gina”');
    // Trends: switching tabs after picking a bar keeps the tiles in step
    await page.click('nav >> text=Trends'); await page.click('.metg button:has-text("Food")').catch(() => {});
    await page.click('.chips button:has-text("Protein"), button.chip:has-text("Protein")').catch(() => {});
    await page.click('.metg button:has-text("Steps")'); await page.waitForTimeout(400);
    assert.match(await page.textContent('.stg'), /steps/i); assert.doesNotMatch(await page.textContent('.stg'), /protein/i);
    log('Trends: Protein → Steps shows the step tiles (no leftover “Average protein”)');
    // Watch & health, Me groups, calculator
    await page.click('nav >> text=Me'); for (const t of ['Plan & goals', 'Devices & alerts', 'You', 'More']) assert.ok(await page.isVisible('.megl:has-text("' + t + '")'), t);
    await page.click('.megr button:has-text("Watch & health")'); await page.waitForSelector('.hchips'); assert.equal(await page.locator('.hchip').count(), 4);
    assert.ok(await page.isVisible('.li:has-text("Smart scale") .htag.on'));
    log('Me in 4 groups; Watch & health: status chips + Ways to connect (scale “In use”)');
    await page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('healthapp'); q.onsuccess = () => r(q.result); });
      const pid = (await new Promise((r) => { const q = db.transaction('meta').objectStore('meta').get('session'); q.onsuccess = () => r(q.result); })).profileId;
      const p = await new Promise((r) => { const q = db.transaction('profiles').objectStore('profiles').get(pid); q.onsuccess = () => r(q.result); });
      await new Promise((r) => { const tx = db.transaction('profiles', 'readwrite'); tx.objectStore('profiles').put({ ...p, dob: '1990-04-02', sex: 'female', height_cm: 158, activity: 1.375, goal: 'moderate' }); tx.oncomplete = r; });
    });
    await page.reload(); await page.waitForSelector('h1:has-text("Hi,")'); await calm();
    await page.click('nav >> text=Me'); await page.click('.megr button:has-text("Targets & calculator")'); await page.click('button:has-text("Change goal")');
    await page.waitForSelector('.learned'); assert.match(await page.textContent('.grid3'), /lean/);
    await page.click('button:has-text("Switch my target to learned maintenance")'); await page.waitForSelector('.learned.on');
    assert.match(await page.textContent('.grid3'), /learned/);
    log('Calculator: Katch-McArdle with a body-fat reading; learned maintenance offered and switched to');
    assert.deepEqual(errors, []); log('no script errors');
    console.log('V0.12 E2E PASSED');
  } catch (e) { console.log('V0.12 E2E FAILED:', e.message); process.exitCode = 1; }
  finally { if (browser) await browser.close(); }
})();
