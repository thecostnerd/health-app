// v0.12: calorie calculator accuracy, learned maintenance, food icons, app colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/public/js/calc.js';
import { guessIcon, ICON_KEYS, foodIconSvg } from '../app/public/js/foodicons.js';

const base = { kg: 64.2, cm: 158, age: 36, sex: 'female' as const, activity: 1.375, goalKg: 60, goal: 'moderate' };
test('BMR: Katch-McArdle when a plausible body-fat reading exists, else Mifflin-St Jeor', () => {
  assert.equal(C.bmrBest(base).method, 'mifflin');
  assert.equal(Math.round(C.bmrBest(base).v), Math.round(C.bmr(64.2, 158, 36, 'female')));
  const k = C.bmrBest({ ...base, bf: 27 }); assert.equal(k.method, 'katch'); assert.equal(Math.round(k.v), Math.round(370 + 21.6 * 64.2 * 0.73));
  assert.equal(C.bmrBest({ ...base, bf: 80 }).method, 'mifflin');   // implausible reading ignored
});
test('protein uses a BMI-25 weight above that, your weight below it', () => {
  assert.equal(C.proteinWeight(60, 170), 60);
  assert.ok(Math.abs(C.proteinWeight(100, 170) - 25 * 1.7 * 1.7) < 0.01);
  assert.ok(Math.abs(C.plan({ ...base, kg: 100 }).protein - 1.6 * 25 * 1.58 * 1.58) < 0.01);
});
test('time to goal is a range; learned maintenance replaces BMR × activity', () => {
  const p = C.plan(base); assert.ok(p.weeks! > 0 && p.weeksHi! > p.weeks!);
  const l = C.plan({ ...base, maint: 2500 }); assert.equal(l.method, 'learned'); assert.equal(l.maint, 2500); assert.equal(l.kcal, 2000);
  assert.ok(C.plan({ ...base, goal: 'maintain' }).weeks == null);
});
test('learned maintenance: intake minus weight trend × 7,700, only with enough data', () => {
  const today = '2026-12-05', diary: any[] = [], weights: any[] = [];
  for (let i = 1; i <= 28; i++) { const d = C.addDays(today, -i); diary.push({ date: d, kcal: 1100 }, { date: d, kcal: 1100 }); }
  for (let i = 0; i <= 28; i += 4) weights.push({ date: C.addDays(today, -i), kg: 64 + i * (0.5 / 7) });   // losing 0.5 kg a week
  const m = C.learnedMaintenance(diary, weights, 1900, today)!;
  assert.ok(m); assert.equal(m.intake, 2200); assert.ok(Math.abs(m.weeklyKg + 0.5) < 0.01);
  assert.ok(Math.abs(m.kcal - (2200 + 550)) <= 10, String(m.kcal));
  assert.equal(C.learnedMaintenance(diary.slice(0, 20), weights, 1900, today), null);   // 10 days logged: not enough
  assert.equal(C.learnedMaintenance(diary, weights.slice(0, 2), 1900, today), null);    // 2 weigh-ins: not enough
  assert.equal(C.learnedMaintenance(diary, weights, 900, today), null);                 // implausible next to the formula
});
test('food icons: chosen icon wins, then keywords, then kind', () => {
  assert.equal(guessIcon('Tapsilog'), 'egg'); assert.equal(guessIcon('Chicken adobo'), 'chicken'); assert.equal(guessIcon('Rice, 1 cup'), 'rice');
  assert.equal(guessIcon('Chicken adobo', { icon: 'pot' }), 'pot');
  assert.equal(guessIcon('Grandma special', { kind: 'recipe' }), 'pot'); assert.equal(guessIcon('Mystery', { barcode: '123' }), 'box'); assert.equal(guessIcon('Mystery'), 'plate');
  assert.equal(ICON_KEYS.length, 32); for (const k of ICON_KEYS) assert.match(foodIconSvg(k, 32, true), /^<svg/);
});

// v0.12.1: every colour in the picker must have its live theme rule in app.css (the 25 v0.12 colours had none).
test('every app colour has a .g-<key> rule with an accent, light and dark', async () => {
  const fs = await import('node:fs');
  const ts = fs.readFileSync(new URL('../app/src/theme.tsx', import.meta.url), 'utf8');   // theme.js needs a browser
  const GRADS = [...ts.matchAll(/\['([a-z]+)', '[^']+', 'linear-gradient/g)].map((m) => [m[1]]);
  const GRAD_GROUPS = JSON.parse(/GRAD_GROUPS[^=]*= (\[.*\]);/.exec(ts)[1].replace(/'/g, '"'));
  assert.equal(GRADS.length, 59);
  const css = fs.readFileSync(new URL('../app/public/css/app.css', import.meta.url), 'utf8');
  for (const [k] of GRADS) {
    assert.match(css, new RegExp('\\.g-' + k + '\\{--g:[^}]*--acc:#[0-9A-F]{6}', 'i'), 'no CSS for ' + k);
    assert.match(css, new RegExp('\\.t-dark\\.g-' + k + '\\{[^}]*--acc:', 'i'), 'no dark CSS for ' + k);
  }
  const grouped = GRAD_GROUPS.flatMap((g: any) => g[1]);
  assert.deepEqual([...grouped].sort(), GRADS.map((g: any) => g[0]).sort());
});
