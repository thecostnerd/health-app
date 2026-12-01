// Run with TZ=Asia/Manila so "local day" matches the phones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const H = await import('../app/public/js/healthcore.js');
const at = (d, t) => new Date(d + 'T' + t + ':00+08:00').toISOString();

test('daily buckets are dated by the local day they start on (Manila)', () => {
  const b = H.bucketsByDay([{ startDate: at('2026-11-30', '00:00'), value: 8120 }, { startDate: at('2026-12-01', '00:00'), value: 7842.6 }]);
  assert.deepEqual(b, { '2026-11-30': 8120, '2026-12-01': 7842.6 });
  assert.equal(H.startOfDayAgo(0, new Date(at('2026-12-01', '20:30'))), at('2026-12-01', '00:00'));
});

test('Apple Watch night: stages add up, in-bed time is not counted as sleep, iPhone in-bed-only record is ignored', () => {
  const W = { sourceId: 'com.apple.health.WATCH', sourceName: 'Apple Watch' }, P = { sourceId: 'com.apple.health.PHONE', sourceName: 'iPhone' };
  const s = (src, a, b, st, day1 = '2026-11-30', day2 = '2026-12-01') => ({ ...src, startDate: at(a < '12:00' ? day2 : day1, a), endDate: at(b < '12:00' || b === '12:00' ? day2 : day1, b), sleepState: st });
  const nights = H.sleepNights([
    s(W, '22:30', '06:40', 'inBed'), s(W, '23:00', '02:00', 'light'), s(W, '02:00', '03:00', 'deep'), s(W, '03:00', '04:00', 'rem'), s(W, '04:00', '04:10', 'awake'), s(W, '04:10', '06:30', 'light'),
    s(P, '22:00', '06:45', 'inBed'),
  ]);
  assert.equal(nights.length, 1);
  const n = nights[0];
  assert.deepEqual([n.date, n.asleep_min, n.deep_min, n.rem_min, n.light_min, n.awake_min, n.staged], ['2026-12-01', 440, 60, 60, 320, 10, true]);
  assert.equal(n.bed_at, at('2026-11-30', '22:30')); assert.equal(n.wake_at, at('2026-12-01', '06:40'));
  assert.equal(H.sourceLabel('ios', n.source), 'apple');
});

test('Health Connect: Garmin is preferred over Samsung for the same night, and never added together', () => {
  const g = { sourceId: 'com.garmin.android.apps.connectmobile', startDate: at('2026-11-30', '23:10'), endDate: at('2026-12-01', '06:20'), stages: [
    { startDate: at('2026-11-30', '23:10'), endDate: at('2026-12-01', '01:00'), stage: 'light' }, { startDate: at('2026-12-01', '01:00'), endDate: at('2026-12-01', '02:30'), stage: 'deep' },
    { startDate: at('2026-12-01', '02:30'), endDate: at('2026-12-01', '04:00'), stage: 'rem' }, { startDate: at('2026-12-01', '04:00'), endDate: at('2026-12-01', '06:20'), stage: 'light' }] };
  const sam = { sourceId: 'com.sec.android.app.shealth', startDate: at('2026-11-30', '22:40'), endDate: at('2026-12-01', '07:00'), sleepState: 'asleep' };
  const [n] = H.sleepNights([g, sam], 'garmin');
  assert.deepEqual([n.date, n.asleep_min, n.deep_min, n.rem_min], ['2026-12-01', 430, 90, 90]);
  assert.equal(H.sourceLabel('android', n.source), 'garmin');
  const [m] = H.sleepNights([g, sam]);            // no preference → the source with more sleep
  assert.equal(m.asleep_min, 500); assert.equal(m.deep_min, null); assert.equal(H.sourceLabel('android', m.source), 'samsung');
});

test('a nap on the same day from the same source is added; tiny fragments are ignored', () => {
  const W = { sourceId: 'w' };
  const nights = H.sleepNights([
    { ...W, startDate: at('2026-11-30', '23:00'), endDate: at('2026-12-01', '06:00'), sleepState: 'asleep' },
    { ...W, startDate: at('2026-12-01', '13:00'), endDate: at('2026-12-01', '13:40'), sleepState: 'asleep' },
    { ...W, startDate: at('2026-12-01', '20:00'), endDate: at('2026-12-01', '20:10'), sleepState: 'asleep' },
  ]);
  assert.equal(nights.length, 1); assert.equal(nights[0].asleep_min, 460); assert.equal(nights[0].deep_min, null);
});
