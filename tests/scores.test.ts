// v0.10: Chichay Sleep Score and Chichay Stress Score.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreNight, scoreAll, bandOf } from '../app/src/sleepscore.ts';
import { stressForDay, stressBand, blockLevel } from '../app/src/stress.ts';

const night = (date: string, asleep: number, awake: number, deep: number | null, rem: number | null, bedH = 23, bedM = 0) => {
  const b = new Date(date + 'T00:00:00'); b.setDate(b.getDate() - 1); b.setHours(bedH, bedM, 0, 0);
  return { date, asleep_min: asleep, awake_min: awake, deep_min: deep, rem_min: rem, bed_at: b.toISOString(), wake_at: new Date(b.getTime() + (asleep + awake) * 60000).toISOString() };
};
const before = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'].map((d) => night(d, 450, 10, 80, 100));

test('sleep: a perfect night scores 100; parts are 45/20/20/15', () => {
  const s = scoreNight(night('2026-12-01', 480, 5, 85, 105), before, 480)!;
  assert.equal(s.score, 100); assert.equal(s.band, 'Excellent');
  assert.deepEqual(['dur', 'cont', 'reg', 'stg'].map((k) => s.parts[k].max), [45, 20, 20, 15]);
});
test('sleep: duration falls in a straight line to 0 at 4 h; shown parts add up to the score', () => {
  const s = scoreNight(night('2026-12-01', 360, 5, 75, 80), before, 480)!;   // 6 h of 8 h → half of 45
  assert.equal(s.parts.dur.pts, 23); assert.equal(Object.values(s.parts).reduce((a, p) => a + (p.pts || 0), 0), s.score);
  assert.equal(scoreNight(night('2026-12-01', 230, 5, 40, 50), before, 480)!.parts.dur.pts, 0);
});
test('sleep: continuity full to 10 min awake, 0 at 70 min; regularity 0 at 90 min off', () => {
  assert.equal(scoreNight(night('2026-12-01', 480, 70, 85, 105), before, 480)!.parts.cont.pts, 0);
  const late = scoreNight(night('2026-12-01', 480, 5, 85, 105, 0, 45), before, 480)!;   // ~105 min later than usual
  assert.equal(late.parts.reg.pts, 0);
});
test('sleep: no stage data → stage points shared out; score still out of 100', () => {
  const s = scoreNight(night('2026-12-01', 480, 5, null, null), before, 480)!;
  assert.equal(s.parts.stg.pts, null); assert.equal(s.score, 100); assert.equal(s.staged, false);
  assert.equal(Object.values(s.parts).reduce((a, p) => a + (p.pts == null ? 0 : p.max), 0), 100);
});
test('sleep: target comes from the person (default 8 h); bands', () => {
  const n = night('2026-12-01', 420, 5, 75, 90);
  assert.ok(scoreNight(n, before, 420)!.score > scoreNight(n, before, 480)!.score);
  assert.deepEqual([95, 85, 70, 50].map((v) => bandOf(v)[1]), ['Excellent', 'Good', 'Fair', 'Poor']);
  const all = scoreAll([...before, n, { ...n, source: 'manual', asleep_min: 100 }], () => 480);
  assert.equal(Object.keys(all).length, 5);
});

const day = (date: string, opts: { calm: number; tense?: number; sleepHr?: number }) => {
  const t0 = new Date(date + 'T00:00:00').getTime(), hr: any[] = [], steps: any[] = [];
  const sleep: [number, number][] = [[t0 - 3600e3, t0 + 6.5 * 3600e3]];
  for (let t = t0; t < t0 + 24 * 3600e3; t += 5 * 60000) {
    const h = (t - t0) / 3600e3, asleep = t < sleep[0][1];
    const walk = h > 12 && h < 12.5;
    if (walk) steps.push({ s: t, e: t + 300000, n: 500 });
    hr.push({ t, bpm: asleep ? (opts.sleepHr ?? 52) : walk ? 110 : 58 + (h > 9 && h < 17 ? (opts.tense ?? opts.calm) : opts.calm) });
  }
  return { t0, hr, steps, sleep };
};
const hist = Array.from({ length: 30 }, () => ({ rhr: 58, sleep_hr: 52 }));

test('stress: needs 7 days of baseline before scoring', () => {
  const d = day('2026-12-01', { calm: 4 });
  assert.equal(stressForDay('2026-12-01', d.t0, d.hr, d.steps, d.sleep, 58, hist.slice(0, 6)).score, null);
  assert.ok(stressForDay('2026-12-01', d.t0, d.hr, d.steps, d.sleep, 58, hist.slice(0, 7)).score != null);
});
test('stress: calm day is Rest, tense day is higher; walking and sleep are not scored', () => {
  const calm = day('2026-12-01', { calm: 3 }), tense = day('2026-12-01', { calm: 3, tense: 26 });
  const a = stressForDay('2026-12-01', calm.t0, calm.hr, calm.steps, calm.sleep, 58, hist)!, b = stressForDay('2026-12-01', tense.t0, tense.hr, tense.steps, tense.sleep, 58, hist)!;
  assert.equal(stressBand(a.score!)[1], 'Rest'); assert.ok(b.score! > a.score! + 20, a.score + " vs " + b.score); assert.ok(b.high_min >= 6 * 60);
  assert.equal(a.blocks.length, 96); assert.ok(a.blocks.slice(0, 24).split('').every((c) => c === 'z')); assert.ok(a.blocks.includes('a')); assert.ok(a.active_min >= 30);
});
test('stress: block levels and raised sleeping heart rate', () => {
  assert.deepEqual([0, 8, 16, 24, 40].map(blockLevel), [0, 25, 50, 75, 100]);
  const d = day('2026-12-01', { calm: 3, sleepHr: 62 }), r = stressForDay('2026-12-01', d.t0, d.hr, d.steps, d.sleep, 58, hist)!;
  assert.equal(r.night_score, 100); assert.equal(r.score, Math.round(r.day_score! * 0.75 + 100 * 0.25));
});

test('v0.10.2: a bed→wake window stretched by a nap leaves Regularity out instead of scoring 0; notes show clock times', () => {
  const n = night('2026-12-01', 420, 0, 70, 90); const stretched = { ...n, awake_min: null, wake_at: new Date(Date.parse(n.wake_at) + 8 * 3600e3).toISOString() };
  const s = scoreNight(stretched, before, 480)!;
  assert.equal(s.parts.reg.pts, null); assert.match(s.parts.reg.note, /nap or a gap/);
  const ok = scoreNight(n, before, 480)!; assert.match(ok.parts.reg.note, /^Middle of the night \d+:\d\d (am|pm) · usual \d+:\d\d (am|pm)/);
  assert.equal(scoreAll([...before, stretched], () => 480)['2026-12-01'].regular, false);
});
