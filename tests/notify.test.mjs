import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || {};
const N = await import('../app/public/js/notify.js');
test('Android app alarms: one weekly alarm per chosen day, Sunday = 1 as Android expects; off/ended reminders skipped', () => {
  const s = N.localSchedule([
    { id: 'r1', title: 'Vitamin D', category: 'supplements', time: '08:00', days: '1000001', enabled: true },
    { id: 'r2', title: 'Off', time: '09:00', days: '1111111', enabled: false },
    { id: 'r3', title: 'Ended', time: '09:00', days: '1111111', end: '2026-11-30', enabled: true },
    { id: 'r4', title: 'Bad time', time: '', days: '1111111', enabled: true },
  ], '2026-12-02');
  assert.deepEqual(s.map((x) => [x.title, x.body, x.schedule.on]), [['Vitamin D', 'Supplements · 08:00', { weekday: 2, hour: 8, minute: 0 }], ['Vitamin D', 'Supplements · 08:00', { weekday: 1, hour: 8, minute: 0 }]]);
  assert.ok(s.every((x) => Number.isInteger(x.id) && x.id > 0 && x.id < 2 ** 31 && x.schedule.allowWhileIdle));
  assert.notEqual(s[0].id, s[1].id);
});
test('test-notification results are explained in plain language', () => {
  assert.match(N.explainTest({ ok: true, result: { ok: true, due: 1, sent: 1, failed: [] } }), /Test sent to 1 phone\./);
  assert.match(N.explainTest({ ok: true, result: { ok: true, due: 0, sent: 0, failed: [] } }), /Turn on notifications" again/);
  assert.throws(() => N.explainTest({ ok: true, result: { ok: true, due: 1, sent: 0, failed: [{ to: 'web.push.apple.com', status: 403, reply: '{"reason":"BadJwtToken"}' }] } }), /web\.push\.apple\.com refused the test \(403.*same "Make keys" click/);
  assert.throws(() => N.explainTest({ ok: false, error: 'worker_secret' }), /PUSH_SECRET is different/);
  assert.throws(() => N.explainTest({ ok: false, error: 'worker_missing_setting', detail: 'VAPID_PRIVATE_JWK is not set on the Worker' }), /A Worker setting is missing: VAPID_PRIVATE_JWK/);
  assert.match(N.explainTest({ ok: true, queued: true }), /within 5 minutes/);
});
