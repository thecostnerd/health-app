import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import * as HI from '../app/src/healthimport.ts';

const rec = (type: string, src: string, s: string, e: string, v: string | number, unit = '') =>
  `  <Record type="${type}" sourceName="${src}" sourceVersion="1" unit="${unit}" creationDate="${e}" startDate="${s}" endDate="${e}" value="${v}"${type.includes('Sleep') ? '/>' : '>\n   <MetadataEntry key="x" value="y"/>\n  </Record>'}`;
const W = 'Jinky&apos;s Apple Watch', P = 'JT IP16 Pro', BAND = 'Hebeanx';
const xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<HealthData locale="en_PH">',
  // Dec 1: Watch 1,736 in two walks; phone recorded the same walks (long records) + 149 while the watch was off
  rec('HKQuantityTypeIdentifierStepCount', W, '2026-12-01 08:00:00 +0800', '2026-12-01 08:20:00 +0800', 1000, 'count'),
  rec('HKQuantityTypeIdentifierStepCount', W, '2026-12-01 17:00:00 +0800', '2026-12-01 17:10:00 +0800', 736, 'count'),
  rec('HKQuantityTypeIdentifierStepCount', P, '2026-12-01 07:55:00 +0800', '2026-12-01 08:40:00 +0800', 520, 'count'),
  rec('HKQuantityTypeIdentifierStepCount', P, '2026-12-01 16:50:00 +0800', '2026-12-01 17:30:00 +0800', 58, 'count'),
  rec('HKQuantityTypeIdentifierStepCount', P, '2026-12-01 21:00:00 +0800', '2026-12-01 21:10:00 +0800', 149, 'count'),
  rec('HKQuantityTypeIdentifierStepCount', BAND, '2026-12-01 21:00:00 +0800', '2026-12-01 21:10:00 +0800', 170, 'count'),   // same walk, lower rank
  // crosses midnight: 100 to Dec 1, 100 to Dec 2
  rec('HKQuantityTypeIdentifierStepCount', W, '2026-12-01 23:50:00 +0800', '2026-12-02 00:10:00 +0800', 200, 'count'),
  rec('HKQuantityTypeIdentifierActiveEnergyBurned', W, '2026-12-01 08:00:00 +0800', '2026-12-01 08:20:00 +0800', 418.4, 'kJ'),
  rec('HKQuantityTypeIdentifierDistanceWalkingRunning', W, '2026-12-01 08:00:00 +0800', '2026-12-01 08:20:00 +0800', 1.2, 'km'),
  rec('HKQuantityTypeIdentifierAppleExerciseTime', W, '2026-12-01 08:00:00 +0800', '2026-12-01 08:20:00 +0800', 20, 'min'),
  rec('HKQuantityTypeIdentifierBodyMass', 'Scale', '2026-12-01 07:00:00 +0800', '2026-12-01 07:00:00 +0800', 186.5, 'lb'),
  rec('HKQuantityTypeIdentifierBodyMass', 'Scale', '2026-11-20 07:00:00 +0800', '2026-11-20 07:00:00 +0800', 85.2, 'kg'),
  rec('HKQuantityTypeIdentifierLeanBodyMass', 'eufy Life', '2026-11-20 07:00:00 +0800', '2026-11-20 07:00:00 +0800', 61.9, 'kg'),
  rec('HKQuantityTypeIdentifierBodyFatPercentage', 'Scale', '2026-12-01 07:00:00 +0800', '2026-12-01 07:00:00 +0800', 0.274, '%'),
  rec('HKQuantityTypeIdentifierWaistCircumference', 'Health', '2026-12-01 07:00:00 +0800', '2026-12-01 07:00:00 +0800', 34.5, 'in'),
  // night to Dec 2: watch stages 23:10–06:21 with 10 min awake = 7 h 01 m; iPhone "Asleep" + In Bed ignored when watch present
  rec('HKCategoryTypeIdentifierSleepAnalysis', P, '2026-12-01 22:50:00 +0800', '2026-12-02 06:40:00 +0800', 'HKCategoryValueSleepAnalysisInBed'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', P, '2026-12-01 23:00:00 +0800', '2026-12-02 06:30:00 +0800', 'HKCategoryValueSleepAnalysisAsleepUnspecified'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', W, '2026-12-01 23:10:00 +0800', '2026-12-02 01:00:00 +0800', 'HKCategoryValueSleepAnalysisAsleepCore'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', W, '2026-12-02 01:00:00 +0800', '2026-12-02 02:00:00 +0800', 'HKCategoryValueSleepAnalysisAsleepDeep'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', W, '2026-12-02 02:00:00 +0800', '2026-12-02 02:10:00 +0800', 'HKCategoryValueSleepAnalysisAwake'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', W, '2026-12-02 02:10:00 +0800', '2026-12-02 03:40:00 +0800', 'HKCategoryValueSleepAnalysisAsleepREM'),
  rec('HKCategoryTypeIdentifierSleepAnalysis', W, '2026-12-02 03:40:00 +0800', '2026-12-02 06:21:00 +0800', 'HKCategoryValueSleepAnalysisAsleepCore'),
  // a night with only the iPhone
  rec('HKCategoryTypeIdentifierSleepAnalysis', P, '2026-11-25 23:30:00 +0800', '2026-11-26 06:17:00 +0800', 'HKCategoryValueSleepAnalysisAsleepUnspecified'),
  rec('HKQuantityTypeIdentifierHeartRate', W, '2026-12-01 08:00:00 +0800', '2026-12-01 08:00:00 +0800', 70, 'count/min'),
  '</HealthData>', ''].join('\n');

function zip(entries: [string, Buffer][]) {   // minimal deflate zip like the Health export
  const parts: Buffer[] = [], cds: Buffer[] = []; let off = 0;
  for (const [name, data] of entries) {
    const comp = zlib.deflateRawSync(data), nb = Buffer.from(name), lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(off, 42);
    parts.push(lh, nb, comp); cds.push(cd, nb); off += 30 + nb.length + comp.length;
  }
  const cdb = Buffer.concat(cds), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, e]);
}

test('reads export.xml out of the Health export zip and rebuilds days like the Health app', async () => {
  const z = zip([['apple_health_export/export_cda.xml', Buffer.from('<x/>')], ['apple_health_export/export.xml', Buffer.from(xml)]]);
  const file = new File([z], 'export.zip');
  let last = 0; const p = await HI.readExport(file, '', (f) => { last = f; });
  assert.equal(last, 1);
  const st = HI.dailyTotals(p.steps);
  assert.equal(Math.round(st['2026-12-01']), 1736 + 149 + 100);   // watch + phone-only gap + half of the midnight walk
  assert.equal(Math.round(st['2026-12-02']), 100);
  const raw = { weights: [{ id: 'manual-w-1', date: '2026-11-20', kg: 85.2 }, { id: 'w-ahk-P1-2026-11-18', date: '2026-11-18', kg: 86 }], measures: [{ id: 'm-hk-P1-bf-20261201070000', date: '2026-12-01', site: 'body_fat', value: 27.4, deleted: true }] };
  const rows = HI.buildRows(p, 'P1', raw, { activity: true, sleep: true, body: true });
  const a = rows.activity_daily.find((r) => r.date === '2026-12-01');
  assert.equal(a.id, 'act-shortcut-P1-2026-12-01'); assert.equal(a.active_kcal, 100); assert.equal(a.distance_m, 1200); assert.equal(a.exercise_min, 20);
  const n = rows.sleep_daily.find((r) => r.date === '2026-12-02');
  assert.equal(n.asleep_min, 421); assert.equal(n.deep_min, 60); assert.equal(n.rem_min, 90); assert.equal(n.light_min, 271); assert.equal(n.awake_min, 10);
  assert.equal(rows.sleep_daily.find((r) => r.date === '2026-11-26').asleep_min, 407);
  // 186.5 lb → 84.59 kg as its own weigh-in; 20 Nov matches a hand-typed weight so it's skipped; the old per-day row is retired
  assert.deepEqual(rows.weights.map((w) => [w.id, w.kg, !!w.deleted]), [['w-hk-P1-20261201070000', 84.59, false], ['w-ahk-P1-2026-11-18', 86, true]]);
  assert.equal(rows.skippedManual, 1); assert.equal(rows.skippedDeleted, 1);   // the body fat reading was deleted by the user: stays deleted
  assert.deepEqual(rows.measures.map((m) => [m.site, m.value]).sort(), [['lean', 61.9], ['waist', 87.6]]);
  for (const t of ['activity_daily', 'sleep_daily', 'weights', 'measures']) for (const r of rows[t]) assert.match(r.id, /^[A-Za-z0-9-]{8,64}$/, 'id accepted by the Sheet');
});

test('"from" date skips older records; a plain export.xml works too', async () => {
  const p = await HI.readExport(new File([xml], 'export.xml'), '2026-12-02');
  assert.equal(p.steps.length, 1);   // only the midnight walk ends on Dec 2
  assert.ok(p.sleep.every((r) => r.b >= Date.parse('2026-12-01T16:00:00Z')));
});

test('lean body mass from the scale is kept as its own reading', async () => {
  const p = await HI.readExport(new File([xml], 'export.xml'));
  const rows = HI.buildRows(p, 'P1', { weights: [], measures: [] }, { activity: false, sleep: false, body: true });
  const lean = rows.measures.find((m: any) => m.site === 'lean');
  assert.equal(lean.value, 61.9); assert.equal(lean.id, 'm-hk-P1-lean-20261120070000');
  for (const t of ['weights', 'measures']) for (const r of rows[t]) assert.match(r.id, /^[A-Za-z0-9-]{8,64}$/);
});
