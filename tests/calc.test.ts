import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/src/calc.ts';

const patty: C.Food = { id: 'p', name: 'Beef patty', kind: 'prepared', ref_qty: 150, ref_unit: 'g', kcal: 215, p: 30, c: 0, f: 10.5, fib: null, piece_g: 150 };
const close = (a: number | null, b: number, eps = 1e-6) => assert.ok(a != null && Math.abs(a - b) < eps, `${a} != ${b}`);

test('portion: brief example 100 g of 150 g/215 kcal = 143.33 kcal', () => { const n = C.portion(patty, 100); close(n.kcal, 143.3333333, 1e-4); close(n.p, 20); assert.equal(n.fib, null); });
test('portion: piece conversion uses the food’s own grams', () => { assert.equal(C.gramsPerUnit(patty, 'piece'), 150); assert.equal(C.gramsPerUnit(patty, 'tbsp'), null); assert.deepEqual(C.unitsFor(patty), ['g', 'kg', 'oz', 'piece']); });
test('totals mark missing values as partial, never as zero', () => { const t = C.sumNut([C.portion(patty, 150), { kcal: 100, p: 1, c: 2, f: 3, fib: 4 }]); close(t.kcal, 315); assert.equal(t.partial.fib, true); assert.equal(t.fib, 4); assert.equal(t.partial.kcal, false); });
test('recipe: brief example 2,400 kcal / 2,000 g cooked = 120 kcal per 100 g; 125 g = 150 kcal', () => {
  const blob: C.Food = { id: 'b', name: 'x', kind: 'ingredient', ref_qty: 100, ref_unit: 'g', kcal: 80, p: 10, c: 0, f: 2, fib: 0 };
  const r = C.recipePer100([{ food: blob, grams: 3000 }], 2000);
  close(r.total.kcal, 2400); close(r.per100.kcal, 120); close((r.per100.kcal as number) * 1.25, 150); assert.equal(r.rawGrams, 3000);
});
test('recipe per-100 is unknown when an ingredient lacks that nutrient', () => { const r = C.recipePer100([{ food: patty, grams: 300 }], 250); assert.equal(r.per100.fib, null); close(r.per100.kcal, (430 / 250) * 100); });
test('Mifflin-St Jeor BMR', () => { close(C.bmr(78.5, 172, 34, 'male'), 10 * 78.5 + 6.25 * 172 - 170 + 5); close(C.bmr(60, 160, 30, 'female'), 600 + 1000 - 150 - 161); });
test('plan: moderate loss is TDEE − 500 rounded, weekly change from 7,700 kcal/kg', () => {
  const o = { kg: 78.5, cm: 172, age: 34, sex: 'male' as const, activity: 1.375, goalKg: 72, goal: 'moderate' };
  const p = C.plan(o), t = C.tdee(o);
  assert.equal(p.kcal, Math.round((t - 500) / 10) * 10); close(p.weeklyKg, ((p.kcal - t) * 7) / 7700); assert.ok(p.towardGoal); assert.equal(p.weeks, Math.ceil(6.5 / Math.abs(p.weeklyKg)));
});
test('plan: safety floor and 1%/week cap', () => {
  const f = C.plan({ kg: 50, cm: 150, age: 60, sex: 'female', activity: 1.2, goalKg: 45, goal: 'aggressive' });
  assert.ok(f.kcal >= 1200); assert.ok(f.warn.length > 0);
  const big = C.plan({ kg: 150, cm: 180, age: 30, sex: 'male', activity: 1.9, goalKg: 100, goal: 'aggressive' });
  assert.ok(big.weeklyKg >= -1.5 - 1e-9);
});
test('plan: gain goal while goal weight is lower moves away from goal', () => { const p = C.plan({ kg: 78, cm: 172, age: 34, sex: 'male', activity: 1.375, goalKg: 72, goal: 'gain' }); assert.equal(p.towardGoal, false); assert.equal(p.weeks, null); });
test('recommendations', () => { const p = C.plan({ kg: 80, cm: 172, age: 34, sex: 'male', activity: 1.375, goalKg: 72, goal: 'moderate' }); const r = C.recommend(p, 80); assert.equal(r.water_ml, 2800); assert.equal(r.steps, 10000); assert.equal(r.p, 120) /* v0.12: 1.6 g × BMI-25 weight (74 kg) */; assert.equal(r.sleep_min, 480); assert.equal(r.fib, Math.round((p.kcal / 1000) * 14)); });
test('age from date of birth', () => { assert.equal(C.ageOn('1992-03-12', '2026-12-01'), 34); assert.equal(C.ageOn('1992-12-02', '2026-12-01'), 33); });
test('moving average uses a 7-day calendar window', () => { const m = C.movingAverage([{ date: '2026-11-01', v: 80 }, { date: '2026-11-05', v: 78 }, { date: '2026-11-09', v: 76 }]); close(m[2].v, 77); close(m[1].v, 79); });
test('dates', () => { assert.equal(C.addDays('2026-12-01', -1), '2026-11-30'); assert.equal(C.daysBetween('2026-11-01', '2026-12-01'), 30); assert.equal(C.dateRange('2026-02-27', '2026-03-01').length, 3); });
test('unit round trips', () => { const u = { ...C.DEFAULT_UNITS, en: 'kJ' as const, w: 'lb' as const, len: 'in' as const, vol: 'fl oz' as const }; close(C.fromEnergy(C.toEnergy(1800, u), u), 1800); close(C.fromW(C.toW(78.5, u), u), 78.5); close(C.toLen(2.54, u), 1); close(C.toVol(29.5735295625, u), 1); close(C.toEnergy(100, u), 418.4); });
test('formatting', () => { assert.equal(C.fmt0(1234.6), '1,235'); assert.equal(C.fmt1(143.333), '143.3'); assert.equal(C.fmtX(150), '150'); assert.equal(C.fmt0(null), '—'); assert.equal(C.fmtHm(412), '6 h 52 m'); });

test('pickDaily: one row per day, empty rows ignored, synced beats manual, newest sync wins (v0.10)', () => {
  const rows = [
    { date: '2026-12-01', source: 'apple', steps: 7000, synced_at: '2026-12-01T10:00:00Z' },
    { date: '2026-12-01', source: 'shortcut', steps: null, active_kcal: 400, synced_at: '2026-12-02T10:00:00Z' },
    { date: '2026-12-01', source: 'manual', steps: 9999, synced_at: '2026-12-03T10:00:00Z' },
    { date: '2026-12-02', source: 'manual', steps: 5000 },
    { date: '2026-12-03', source: 'apple', steps: 4000, synced_at: '2026-12-03T08:00:00Z' },
    { date: '2026-12-03', source: 'shortcut', steps: 4100, synced_at: '2026-12-03T09:00:00Z' },
    { date: '2026-12-04', source: 'apple', steps: '', synced_at: '2026-12-04T08:00:00Z' },
  ];
  assert.equal(C.dailyValue(rows, '2026-12-01', 'steps'), 7000);
  assert.equal(C.dailyValue(rows, '2026-12-01', 'active_kcal'), 400);
  assert.equal(C.dailyValue(rows, '2026-12-02', 'steps'), 5000);
  assert.equal(C.dailyValue(rows, '2026-12-03', 'steps'), 4100);
  assert.equal(C.dailyValue(rows, '2026-12-04', 'steps'), null);
});

test('logStreak: days in a row, today pending, one forgiven skip per 7 days, states (v0.10.1)', () => {
  const T = '2026-12-10', has = (list: string[]) => (d: string) => list.includes(d);
  const run = (n: number, from = T, skip: string[] = []) => Array.from({ length: n }, (_, i) => C.addDays(from, -i)).filter((d) => !skip.includes(d));
  assert.deepEqual([C.logStreak(has(run(10)), T).days, C.logStreak(has(run(10)), T).state], [10, 'fire']);
  const pending = C.logStreak(has(run(4, '2026-12-09')), T); assert.deepEqual([pending.days, pending.state, pending.today], [4, 'going', false]);
  const saved = C.logStreak(has(run(12, T, ['2026-12-08'])), T); assert.deepEqual([saved.days, saved.state, saved.skips], [11, 'saved', ['2026-12-08']]);
  assert.equal(C.logStreak(has(run(12, T, ['2026-12-08', '2026-12-07'])), T).days, 2);   // two missed in a row ends it
  assert.deepEqual([C.logStreak(has(run(5, '2026-12-07')), T).days, C.logStreak(has(run(5, '2026-12-07')), T).state], [0, 'out']);
  const old = C.logStreak(has(run(30, T, ['2026-11-25'])), T); assert.equal(old.state, 'fire');   // a skip more than a week ago
});
