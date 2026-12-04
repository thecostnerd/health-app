// v0.11: calorie card moods, badges, insights / weekly recap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moodNow, dayMood, usualCurve, shareAt, DEFAULT_CURVE, pastMood } from '../app/public/js/mood.js';
import { computeBadges, newlyEarned, earnedMap, shownLevel, BADGES, TOTAL_LEVELS, rowId, almostThere } from '../app/public/js/badges.js';
import { nextUp, frequentFoods, insights, weeklyRecap, weekStart } from '../app/public/js/insights.js';
import * as C from '../app/public/js/calc.js';

test('moods: judged against the time of day', () => {
  const m = (eaten: number, h: number) => moodNow(eaten, 2000, h, DEFAULT_CURVE).key;
  assert.equal(m(0, 6.5), 'sleepy');            // before the usual first meal: never sad
  assert.equal(m(1050, 13), 'ontrack');
  assert.equal(m(750, 15), 'behind'); assert.equal(m(600, 15), 'low');
  assert.equal(m(520, 19.5), 'low'); assert.equal(m(600, 10), 'ontrack');   // 600 at 10 am is fine, at 7:30 pm it isn't
  assert.equal(m(1880, 20.5), 'near'); assert.equal(m(1985, 21), 'nailed'); assert.equal(m(1985, 15), 'near');
  assert.equal(m(2150, 21), 'over'); assert.equal(m(2600, 21), 'wayover');
  assert.match(moodNow(520, 2000, 19.5, DEFAULT_CURVE).tip, /1,480 kcal/); assert.equal(moodNow(2600, 2000, 21, DEFAULT_CURVE).tag, 'Over by 600 kcal');
  assert.ok(moodNow(1050, 2000, 13, DEFAULT_CURVE).k > 0 && moodNow(520, 2000, 19.5, DEFAULT_CURVE).k < 0 && moodNow(2600, 2000, 21, DEFAULT_CURVE).amp > 0);
});
test('moods: the usual pace is learned from when you log (5 days needed)', () => {
  const diary: any[] = [];
  for (let i = 1; i <= 6; i++) { const d = C.addDays('2026-12-10', -i), [y, m, dd] = d.split('-').map(Number);
    diary.push({ date: d, meal: 'Lunch', kcal: 1000, logged_at: new Date(y, m - 1, dd, 11, 0).toISOString() }, { date: d, meal: 'Dinner', kcal: 1000, logged_at: new Date(y, m - 1, dd, 22, 0).toISOString() }); }
  const c = usualCurve(diary, '2026-12-10'); assert.equal(c.learned, true); assert.equal(c.n, 6);
  assert.equal(shareAt(c.pts, 12), 0.5); assert.equal(shareAt(c.pts, 22), 1);
  assert.equal(moodNow(900, 2000, 20, c.pts).key, 'ontrack');   // late eater: 900 by 8 pm is their normal
  assert.equal(moodNow(900, 2000, 20, DEFAULT_CURVE).key, 'low');
  assert.equal(usualCurve(diary.slice(0, 6), '2026-12-10').learned, false);
});
test('moods: finished days', () => {
  assert.deepEqual([1000, 1500, 1800, 2000, 2100, 2300].map((k) => dayMood(k, 2000)), ['low', 'behind', 'ontrack', 'nailed', 'over', 'wayover']);
  assert.equal(dayMood(0, 2000, false), null); assert.equal(pastMood(1000, 2000).tag, 'Ended low');
});

const day = (d: string, h: number, meal: string, kcal: number, extra: any = {}) => { const [y, m, dd] = d.split('-').map(Number); return { id: d + meal + h, date: d, meal, kcal, p: 40, c: 70, f: 20, fib: 10, logged_at: new Date(y, m - 1, dd, h, 0).toISOString(), ...extra }; };
const tg = () => ({ kcal: 2000, p: 110, c: 220, f: 60, fib: 28, steps: 8000, water_ml: 2000, goal_kg: 60 });
const base = (diary: any[], extra: any = {}) => computeBadges({ today: '2026-12-31', pid: 'p1', profile: { created_at: '2025-12-01T00:00:00Z', dob: '1990-12-24' }, diary, targetsOn: tg, water: [], activity: [], sleepRows: [], sleepScores: {}, stress: [], weights: [], measures: [], plan: [], foods: [], explored: [], ...extra });
const lv = (st: any[], k: string) => st.find((s) => s.def.key === k);

test('badges: 50 badges, 145 levels; streaks, Kain Na!, Sakto!, Balik-Loob', () => {
  assert.equal(BADGES.length, 50); assert.equal(TOTAL_LEVELS, 145);
  const diary: any[] = [];
  C.dateRange('2026-12-01', '2026-12-10').forEach((d) => { diary.push(day(d, 8, 'Breakfast', 500), day(d, 12, 'Lunch', 700), day(d, 19, 'Dinner', 800)); });
  C.dateRange('2026-12-20', '2026-12-24').forEach((d) => diary.push(day(d, 12, 'Lunch', 777)));
  const st = base(diary);
  assert.equal(lv(st, 'streak').value, 10); assert.equal(lv(st, 'streak').level, 1);
  assert.equal(lv(st, 'kainna').value, 10); assert.equal(lv(st, 'kainna').level, 2);
  assert.equal(lv(st, 'agahan').value, 10); assert.equal(lv(st, 'sakto').value, 10); assert.equal(lv(st, 'bullseye').value, 10);
  assert.equal(lv(st, 'balikloob').value, 1); assert.equal(lv(st, 'suwerte').value, 1); assert.deepEqual(lv(st, 'noche').years, [2026]);
  assert.equal(lv(st, 'anibersaryo').level, 1);
});
test('badges: nothing rewards eating less; under-budget days earn no calorie badges', () => {
  const diary = C.dateRange('2026-12-01', '2026-12-20').map((d) => day(d, 12, 'Lunch', 900));
  const st = base(diary);
  ['bullseye', 'sakto', 'ngiti', 'weekend'].forEach((k) => assert.equal(lv(st, k).value, 0, k));
  assert.ok(BADGES.every((b) => !/lose|less|under/i.test(b.name)));
});
test('badges: never taken away; saved rows and new levels', () => {
  const st = base([day('2026-12-30', 12, 'Lunch', 2000)]);
  const fresh = newlyEarned(st, {}); assert.ok(fresh.some((x) => x.key === 'silog' && x.level === 1));
  const saved = earnedMap([{ key: 'streak', level: 3, earned_at: '2026-01-01' }, { key: 'silog', level: 1 }]);
  assert.equal(shownLevel(lv(st, 'streak'), saved), 3);            // data now says 1 day, the saved Gold stays
  assert.ok(!newlyEarned(st, saved).some((x) => x.key === 'silog'));
  assert.match(rowId('abc-123', 'streak', 2), /^bdg-streak-2-abc123$/);
});
test('badges: goal weight levels follow direction and cap at the goal', () => {
  const w = (d: string, kg: number) => ({ date: d, kg });
  const st = base([], { weights: [w('2026-01-01', 70), w('2026-03-01', 68.8), w('2026-05-01', 64.9), w('2026-07-01', 60.1), w('2026-08-01', 60.4), w('2026-09-01', 60.9), w('2026-09-25', 60.5), w('2026-10-01', 59.8)] });
  assert.equal(lv(st, 'goal').value, 4);
  const gain = computeBadges({ today: '2026-12-31', pid: 'p', profile: {}, diary: [], targetsOn: () => ({ goal_kg: 55 }), water: [], activity: [], sleepRows: [], sleepScores: {}, stress: [], weights: [w('2026-01-01', 50), w('2026-03-01', 51.2)], measures: [], plan: [], foods: [], explored: [] });
  assert.equal(lv(gain, 'goal').value, 1);
});
test('badges: steps, water streaks, explorer, almost there', () => {
  const act = C.dateRange('2026-12-01', '2026-12-14').map((d, i) => ({ date: d, source: 'apple', steps: i < 5 ? 21000 : 9000, distance_m: 4000, exercise_min: 30, synced_at: 'x' }));
  const water = C.dateRange('2026-12-01', '2026-12-08').map((d) => ({ date: d, ml: 2000 }));
  const st = base([], { activity: act, water, explored: ['analytics', 'plan', 'scan', 'photo', 'water', 'appearance'] });
  assert.equal(lv(st, 'tenk').value, 5); assert.equal(lv(st, 'twentyk').level, 2); assert.equal(lv(st, 'lakadpa').value, 2); assert.equal(lv(st, 'activeweek').value, 2);
  assert.equal(lv(st, 'tubig').value, 8); assert.equal(lv(st, 'tubig').level, 1); assert.equal(lv(st, 'explorer').level, 1); assert.equal(lv(st, 'marathon').value, 1);
  assert.ok(almostThere(st).every((s) => s.prog >= 0.3 && s.prog < 1));
});

test('next up: next meal, its share of what is left, and frequent foods', () => {
  const today = [day('2026-12-10', 8, 'Breakfast', 500), day('2026-12-10', 12, 'Lunch', 700)];
  assert.deepEqual(nextUp(today, 18, 800, 30), { meal: 'Dinner', kcal: 800, protein: 30 });
  assert.equal(nextUp(today, 15, 800, 30)!.meal, 'Dinner'); assert.equal(nextUp(today, 15, 800, 30)!.kcal, 600);   // snacks still to come
  assert.equal(nextUp(today.concat([day('2026-12-10', 19, 'Dinner', 600)]), 22, 200, 0), null);
  const hist = ['2026-12-01', '2026-12-02', '2026-12-03'].flatMap((d) => [day(d, 19, 'Dinner', 400, { name: 'Sinigang', food_id: 'f-sin' }), day(d, 19, 'Dinner', 240, { name: 'Rice', food_id: 'f-rice' })]).concat([day('2026-12-04', 19, 'Dinner', 500, { name: 'Pizza', food_id: 'f-piz' })]);
  assert.deepEqual(frequentFoods(hist, 'Dinner', '2026-12-09', 2).map((e) => e.name).sort(), ['Rice', 'Sinigang']);
});
test('insights and weekly recap', () => {
  const diary: any[] = [];
  C.dateRange('2026-11-10', '2026-12-09').forEach((d) => { const [y, m, dd] = d.split('-').map(Number), we = [0, 6].includes(new Date(y, m - 1, dd).getDay());
    diary.push(day(d, 8, 'Breakfast', 400, { p: 8 }), day(d, 12, 'Lunch', we ? 1200 : 700), day(d, 19, 'Dinner', 700)); });
  const ins = insights({ diary, targetsOn: tg, sleep: [], activity: [], stress: [], today: '2026-12-10' });
  assert.ok(ins.some((x) => x.k === 'weekend' && /Weekends run \d+ kcal higher/.test(x.title)));
  assert.ok(ins.some((x) => x.k === 'protein' && /breakfast/.test(x.title)));
  assert.equal(weekStart('2026-12-10'), '2026-12-07');
  const r = weeklyRecap({ diary, targetsOn: tg, activity: [], sleepScores: {}, start: '2026-11-30' });
  assert.equal(r.logged, 7); assert.equal(r.moods.length, 7); assert.match(r.tip, /Saturday|Sunday/);
});
